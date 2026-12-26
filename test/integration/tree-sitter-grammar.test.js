const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const { Point } = require("lumine");
const fs = require("fs");
const path = require("path");

const highlightsPath = path.join(__dirname, "../..", "grammars", "crystal-highlights.scm");

// Asserts the scopes the grammar actually produces, using the fixture beside
// this file. `runGrammarTests` reads `<- scope` and `^ scope` assertions out of
// the fixture's own comments, so the fixture is the readable spec.
//
// A fixture whose assertions never run still reports green, so break one
// expected scope and confirm this fails before trusting it.

describe("Crystal Tree-sitter grammar", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-crystal");
  });

  afterEach(() => editor?.destroy());

  async function highlightCaptures(options) {
    const queryCaptures = (await editor.getGrammar().getQuery("highlightsQuery")).captures(
      editor.languageMode.tree.rootNode,
      options,
    );
    return queryCaptures;
  }

  it("tokenizes the fixture", async () => {
    await runGrammarTests(path.join(__dirname, "../../spec/fixtures", "sample.cr"), /#/);
  });

  it("distinguishes opening and closing literal delimiters, including empty literals", async () => {
    editor = await lumine.workspace.open("delimiters.cr");
    editor.setText("text = \"\"; pattern = //; char = 'x'; command = ``");
    await editor.getBuffer().getLanguageMode().ready;

    const scopesAt = (text, occurrence = 0) => {
      const line = editor.lineTextForBufferRow(0);
      let column = -1;
      for (let index = 0; index <= occurrence; index++) column = line.indexOf(text, column + 1);
      return editor.scopeDescriptorForBufferPosition([0, column]).getScopesArray();
    };

    assert.ok(scopesAt('"', 0).includes("punctuation.definition.string.begin.crystal"));
    assert.ok(!scopesAt('"', 0).includes("punctuation.definition.string.end.crystal"));
    assert.ok(scopesAt('"', 1).includes("punctuation.definition.string.end.crystal"));
    assert.ok(!scopesAt('"', 1).includes("punctuation.definition.string.begin.crystal"));
    assert.ok(scopesAt("/", 0).includes("punctuation.definition.regexp.begin.crystal"));
    assert.ok(!scopesAt("/", 0).includes("punctuation.definition.regexp.end.crystal"));
    assert.ok(scopesAt("/", 1).includes("punctuation.definition.regexp.end.crystal"));
    assert.ok(!scopesAt("/", 1).includes("punctuation.definition.regexp.begin.crystal"));
    assert.ok(scopesAt("'", 0).includes("punctuation.definition.character.begin.crystal"));
    assert.ok(scopesAt("'", 1).includes("punctuation.definition.character.end.crystal"));
    assert.ok(scopesAt("`", 0).includes("punctuation.definition.string.begin.crystal"));
    assert.ok(!scopesAt("`", 0).includes("punctuation.definition.string.end.crystal"));
    assert.ok(scopesAt("`", 1).includes("punctuation.definition.string.end.crystal"));
    assert.ok(!scopesAt("`", 1).includes("punctuation.definition.string.begin.crystal"));
  });

  it("keeps raw captures bounded on literal-heavy CRLF input", async () => {
    editor = await lumine.workspace.open("capture-budget.cr");
    editor.setText(
      Array.from(
        { length: 1000 },
        (_, index) =>
          `value_${index} = "text"; pattern_${index} = /item/; char_${index} = 'x' # generated`,
      ).join("\r\n"),
    );
    await editor.getBuffer().getLanguageMode().ready;

    assert.ok((await highlightCaptures()).length <= 28000);
    assert.ok(
      (
        await highlightCaptures({
          startPosition: new Point(400, 0),
          endPosition: new Point(406, 0),
        })
      ).length <= 170,
    );
  });

  it("keeps named arguments local inside a 6000-row argument list", async () => {
    assert.ok(!fs.readFileSync(highlightsPath, "utf8").includes("(argument_list\n  (named_expr"));

    editor = await lumine.workspace.open("large-arguments.cr");
    editor.setText(
      ["call(", ...Array.from({ length: 6000 }, (_, index) => `  key_${index}: value,`), ")"].join(
        "\r\n",
      ),
    );
    await editor.getBuffer().getLanguageMode().ready;
    const captures = await highlightCaptures({
      startPosition: new Point(3000, 0),
      endPosition: new Point(3006, 0),
    });

    assert.ok(captures.length <= 64);
    assert.equal(
      captures.every(
        (capture) =>
          capture.node.startPosition.row >= 3000 && capture.node.startPosition.row < 3006,
      ),
      true,
    );
  });

  it("keeps command escapes local inside a 6000-row command literal", async () => {
    assert.ok(!fs.readFileSync(highlightsPath, "utf8").includes("(command\n  (escape_sequence)"));

    editor = await lumine.workspace.open("large-command.cr");
    const lines = ["value = `"];
    for (let index = 0; index < 6000; index++) lines.push("  \\n");
    lines.push("`");
    editor.setText(lines.join("\r\n"));
    await editor.getBuffer().getLanguageMode().ready;
    const captures = await highlightCaptures({
      startPosition: new Point(3000, 0),
      endPosition: new Point(3006, 0),
    });
    const escapes = captures.filter(
      (capture) => capture.name === "constant.character.escape.crystal",
    );

    assert.equal(escapes.length, 6);
    assert.equal(
      escapes.every(
        (capture) =>
          capture.node.startPosition.row >= 3000 && capture.node.startPosition.row < 3006,
      ),
      true,
    );
  });
});
