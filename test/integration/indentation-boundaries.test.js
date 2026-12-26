const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("language-crystal indentation boundaries", () => {
  let editor;
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-crystal");
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.crystal"));
    editor.update({ tabLength: 4, softTabs: true });
    await editor.whenGrammarSettled();
  });
  afterEach(() => editor?.destroy());

  it("preserves an open list after string interpolation", async () => {
    editor.setText('items = ["#{value}",\n]');
    await editor.whenGrammarSettled();
    editor.setCursorBufferPosition([0, Infinity]);
    editor.insertText("\n", { autoIndent: true, autoIndentNewline: true });
    await editor.whenGrammarSettled();
    assert.equal(editor.lineTextForBufferRow(1), " ".repeat(4));
    assert.equal(editor.getCursorBufferPosition().column, 4);
  });

  it("still indents block keywords", async () => {
    editor.setText("if ready\nend");
    await editor.whenGrammarSettled();
    editor.setCursorBufferPosition([0, Infinity]);
    editor.insertText("\n", { autoIndent: true, autoIndentNewline: true });
    await editor.whenGrammarSettled();
    assert.equal(editor.lineTextForBufferRow(1), " ".repeat(4));
    assert.equal(editor.getCursorBufferPosition().column, 4);
  });
});
