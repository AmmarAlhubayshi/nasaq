const vscode = require("vscode");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
async function until(check) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) { const value = await check(); if (value) return value; await new Promise(resolve => setTimeout(resolve, 50)); }
  throw new Error("Editor acceptance condition timed out");
}
exports.run = async () => {
  const completed = [], report = process.env.NASAQ_EDITOR_REPORT;
  const uri = vscode.Uri.file(path.join(process.env.NASAQ_EDITOR_FIXTURE, "main.nasq"));
  const valid = 'use typescript "numbers" as n;\nflow x(v: Order) { let r = n.prepare(v); return r; }';
  try {
    await fs.writeFile(uri.fsPath, valid.replace("x(v: Order)", "x(v: Order) -> Receipt"));
    const document = await vscode.workspace.openTextDocument(uri);
    const editor = await vscode.window.showTextDocument(document);
    const extension = vscode.extensions.getExtension("nasaq-local.nasaq-local"); assert.ok(extension);
    await extension.activate();
    await until(() => vscode.languages.getDiagnostics(uri).some(d => String(d.code) === "RETURN_TYPE_MISMATCH")); completed.push("output-contract-diagnostic");
    const replace = text => editor.edit(builder => builder.replace(new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)), text));
    await replace(valid);
    await until(() => vscode.languages.getDiagnostics(uri).length === 0);
    const position = document.positionAt(document.getText().lastIndexOf("r;"));
    const definitions = await vscode.commands.executeCommand("vscode.executeDefinitionProvider", uri, position);
    assert.equal(definitions.length, 1); assert.equal(document.getText(definitions[0].range), "r"); completed.push("definition");
    const rename = await vscode.commands.executeCommand("vscode.executeDocumentRenameProvider", uri, position, "ready");
    assert.ok(rename); assert.equal(await vscode.workspace.applyEdit(rename), true);
    assert.ok(document.getText().includes("let ready =")); assert.ok(document.getText().includes("return ready;")); completed.push("rename");
    const partial = 'use typescript "numbers" as n;\nflow x(v: Order) { return v |> n.pre; }';
    await replace(partial);
    const suggestions = await until(async () => {
      const list = await vscode.commands.executeCommand("vscode.executeCompletionItemProvider", uri, document.positionAt(partial.indexOf("n.pre") + 5), ".");
      return list?.items.find(item => (typeof item.label === "string" ? item.label : item.label.label) === "prepare");
    });
    assert.ok(suggestions.textEdit); await editor.edit(builder => builder.replace(suggestions.textEdit.range, suggestions.textEdit.newText));
    assert.ok(document.getText().includes("n.prepare;")); completed.push("completion-accepted");
    const edits = await vscode.commands.executeCommand("vscode.executeFormatDocumentProvider", uri, { tabSize: 2, insertSpaces: true });
    const formatted = new vscode.WorkspaceEdit(); formatted.set(uri, edits); await vscode.workspace.applyEdit(formatted);
    assert.ok(document.getText().includes("\n    |> n.prepare;")); completed.push("formatting");
    await document.save(); await vscode.commands.executeCommand("workbench.action.closeActiveEditor");
    completed.push("document-close");
    await fs.mkdir(path.dirname(report), { recursive: true });
    await fs.writeFile(report, JSON.stringify({ passed: true, vscode: vscode.version, completed, source: "isolated-generated-fixture", humanUsability: "not-performed" }, null, 2));
  } catch (error) {
    await fs.mkdir(path.dirname(report), { recursive: true });
    await fs.writeFile(report, JSON.stringify({ passed: false, vscode: vscode.version, completed }, null, 2)); throw error;
  }
};
