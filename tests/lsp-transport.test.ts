import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Writable } from "node:stream";
import { createMessageConnection, StreamMessageReader, StreamMessageWriter } from "vscode-jsonrpc/node";
import { TextDocument } from "vscode-languageserver-textdocument";
const uri = "file:///C:/nasaq-lsp/main.nasq";
const text = 'use typescript "numbers" as n;\nflow x(v: Order) { let r = n.prepare(v); return r; }';
type Notice = { uri: string; version?: number; diagnostics: Array<{ code: string; range: unknown }> };
async function client() {
  const child = spawn(process.execPath, ["--import", "tsx", "src/lsp/main.ts", "--stdio", `--clientProcessId=${process.pid}`], { stdio: "pipe", windowsHide: true });
  const fragmented = new Writable({ write(chunk, _encoding, done) {
    // Split both headers and UTF-8 bodies. Only the test fragments frames; server framing is Microsoft's.
    const buffer = Buffer.from(chunk); child.stdin.write(buffer.subarray(0, 1));
    child.stdin.write(buffer.subarray(1, 9)); child.stdin.write(buffer.subarray(9), done);
  } });
  const connection = createMessageConnection(new StreamMessageReader(child.stdout), new StreamMessageWriter(fragmented));
  const notices: Notice[] = []; const waiting: Array<() => void> = [];
  connection.onNotification("textDocument/publishDiagnostics", (notice: Notice) => { notices.push(notice); waiting.splice(0).forEach(resolve => resolve()); });
  connection.listen();
  const notice = async (predicate: (item: Notice) => boolean) => {
    for (;;) {
      const found = notices.find(predicate); if (found) return found;
      await Promise.race([new Promise<void>(resolve => waiting.push(resolve)), new Promise<never>((_, reject) => { const timer = setTimeout(() => reject(new Error("diagnostics timeout")), 5000); timer.unref(); })]);
    }
  };
  const stop = () => { connection.dispose(); fragmented.destroy(); child.kill(); };
  return { child, connection, notice, stop };
}
test("stdio LSP initializes, synchronizes fragmented UTF-8 messages, rejects large source and shuts down", { timeout: 20000 }, async () => {
  const c = await client();
  try {
    const initialized = await c.connection.sendRequest<{ capabilities: { textDocumentSync: { change: number }; renameProvider: boolean } }>("initialize", { processId: null, capabilities: { workspace: { workspaceEdit: { documentChanges: true } } } });
    assert.equal(initialized.capabilities.textDocumentSync.change, 1);
    assert.equal(initialized.capabilities.renameProvider, true);
    await c.connection.sendNotification("initialized", {});
    await c.connection.sendNotification("textDocument/didOpen", { textDocument: { uri, languageId: "nasaq", version: 1, text: text + "\n# العربية" } });
    assert.equal((await c.notice(n => n.uri === uri && n.version === 1)).diagnostics.length, 0);
    await c.connection.sendNotification("textDocument/didChange", { textDocument: { uri, version: 2 }, contentChanges: [{ text: 'use typescript "numbers" as n;\nflow x(v: Order) {\nlet r n.prepare(v);\nreturn v |> ;\n}' }] });
    assert.equal((await c.notice(n => n.version === 2)).diagnostics.length, 2);
    await c.connection.sendNotification("textDocument/didChange", { textDocument: { uri, version: 3 }, contentChanges: [{ text: "x".repeat(50000) }] });
    await c.connection.sendNotification("textDocument/didChange", { textDocument: { uri, version: 3 }, contentChanges: [{ text }] });
    assert.equal((await c.notice(n => n.version === 3)).diagnostics.length, 0);
    await assert.rejects(c.connection.sendRequest("unknown/nasaq", {}), { code: -32601 });
    await c.connection.sendNotification("textDocument/didClose", { textDocument: { uri } });
    assert.equal((await c.notice(n => n.version === undefined)).diagnostics.length, 0);
    const exited = new Promise<number | null>(resolve => c.child.once("exit", resolve));
    await c.connection.sendRequest("shutdown"); await c.connection.sendNotification("exit");
    assert.equal(await exited, 0);
  } finally { c.stop(); }
});
test("LSP features use exact ranges, versioned rename and request cancellation", { timeout: 20000 }, async () => {
  const c = await client();
  try {
    await c.connection.sendRequest("initialize", { processId: null, capabilities: { workspace: { workspaceEdit: { documentChanges: true } } } });
    await c.connection.sendNotification("textDocument/didOpen", { textDocument: { uri, languageId: "nasaq", version: 7, text } });
    await c.notice(n => n.version === 7);
    const doc = TextDocument.create(uri, "nasaq", 7, text), position = doc.positionAt(text.lastIndexOf("r;"));
    const definition = await c.connection.sendRequest<{ range: { start: { line: number; character: number } } }>("textDocument/definition", { textDocument: { uri }, position });
    assert.deepEqual(definition.range.start, doc.positionAt(text.indexOf("r =")));
    const edit = await c.connection.sendRequest<{ documentChanges: Array<{ textDocument: { version: number }; edits: unknown[] }> }>("textDocument/rename", { textDocument: { uri }, position, newName: "ready" });
    assert.equal(edit.documentChanges[0].textDocument.version, 7); assert.equal(edit.documentChanges[0].edits.length, 2);
    const observer = new StreamMessageReader(c.child.stdout);
    const cancelled = new Promise<unknown>(resolve => observer.listen(message => { if ("id" in message && message.id === "cancel-probe" && "error" in message) resolve(message.error); }));
    const frame = (message: unknown) => { const body = JSON.stringify(message); return Buffer.from(`Content-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`); };
    // Deliver request and cancellation in the same packet to avoid racing an already-finished request.
    c.child.stdin.write(Buffer.concat([frame({ jsonrpc: "2.0", id: "cancel-probe", method: "textDocument/hover", params: { textDocument: { uri }, position } }), frame({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id: "cancel-probe" } })]));
    assert.equal((await cancelled as {code: number}).code, -32800); observer.dispose();
    const edits = await c.connection.sendRequest<Array<{ newText: string }>>("textDocument/formatting", { textDocument: { uri }, options: { tabSize: 2, insertSpaces: true } });
    assert.ok(edits[0].newText.includes("\n  let r"));
    const incomplete = 'use typescript "numbers" as n; flow x(v: Order) { return v |> n.pre }';
    await c.connection.sendNotification("textDocument/didChange", { textDocument: { uri, version: 8 }, contentChanges: [{ text: incomplete }] });
    await c.notice(n => n.version === 8);
    const completions = await c.connection.sendRequest<Array<{ label: string; detail: string }>>("textDocument/completion", { textDocument: { uri }, position: TextDocument.create(uri, "nasaq", 8, incomplete).positionAt(incomplete.indexOf("n.pre") + 5) });
    assert.equal(completions[0].label, "prepare"); assert.ok(completions[0].detail.includes("1.0.0"));
  } finally { c.stop(); }
});
