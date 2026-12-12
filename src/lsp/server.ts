import { createConnection, StreamMessageReader, StreamMessageWriter, TextDocumentSyncKind, ResponseError, ErrorCodes, LSPErrorCodes, type CancellationToken, type Position, type Range } from "vscode-languageserver/node";
import { TextDocument } from "vscode-languageserver-textdocument";
import { DocumentService, DocumentError, localDocumentUri } from "../editor/documents.ts";
import { ToolingError } from "../core/tooling.ts";

/** Official Microsoft JSON-RPC transport. Stdio only; no file reads, subprocess adapters or network listener. */
export function startLanguageServer() {
  const reader = new StreamMessageReader(process.stdin);
  const connection = createConnection(reader, new StreamMessageWriter(process.stdout), { maxParallelism: 2,
    connectionStrategy: { cancelUndispatched: () => ({ jsonrpc: "2.0", id: null, error: { code: LSPErrorCodes.RequestCancelled, message: "Request cancelled before dispatch" } }) },
  });
  const documents = new DocumentService(), versions = new Map<string, number>();
  let shutdown = false, versionedEdits = false;
  const current = (uri: string) => {
    const version = versions.get(localDocumentUri(uri));
    if (version === undefined) throw new DocumentError("NOT_OPEN");
    const record = documents.read(uri, version);
    return { ...record, uri, doc: TextDocument.create(uri, "nasaq", version, record.text) };
  };
  const offset = (doc: TextDocument, position: Position) => {
    if (!Number.isSafeInteger(position.line) || !Number.isSafeInteger(position.character) || position.line < 0 || position.character < 0) throw new ResponseError(ErrorCodes.InvalidParams, "Invalid UTF-16 position");
    const result = doc.offsetAt(position), actual = doc.positionAt(result);
    if (actual.line !== position.line || actual.character !== position.character) throw new ResponseError(ErrorCodes.InvalidParams, "Position outside document");
    return result;
  };
  const range = (doc: TextDocument, start: number, end: number): Range => ({ start: doc.positionAt(start), end: doc.positionAt(end) });
  const report = (uri: string) => {
    const { version, doc } = current(uri);
    const issues = documents.snapshot(uri, version).issues;
    void connection.sendDiagnostics({ uri, version, diagnostics: issues.map(issue => ({
      range: issue.span ? range(doc, issue.span.start, issue.span.end) : { start: { line: issue.line - 1, character: 0 }, end: { line: issue.line - 1, character: 0 } },
      severity: issue.severity === "error" ? 1 : 2, code: issue.code, source: "nasaq", message: issue.message,
      ...("expected" in issue && issue.expected ? { data: { expected: issue.expected } } : {}),
    })) });
  };
  const notification = (work: () => void) => {
    if (shutdown) return;
    try { work(); } catch { connection.console.warn("Document notification rejected: invalid URI, source, capacity or version"); }
  };
  async function request<T>(uri: string, token: CancellationToken, work: (record: ReturnType<typeof current>) => T): Promise<T> {
    if (shutdown) throw new ResponseError(ErrorCodes.InvalidRequest, "Server is shutting down");
    const controller = new AbortController(), subscription = token.onCancellationRequested(() => controller.abort());
    if (token.isCancellationRequested) controller.abort();
    try {
      const record = current(uri);
      return await documents.request(uri, record.version, controller.signal, async () => {
        // Yield to transport cancellation/change notifications before bounded synchronous analysis.
        await new Promise<void>(resolve => setImmediate(resolve));
        if (controller.signal.aborted) throw new DocumentError("CANCELLED");
        return work(record);
      });
    } catch (error) {
      if (error instanceof ResponseError) throw error;
      if (error instanceof DocumentError) throw new ResponseError(error.code === "CANCELLED" ? LSPErrorCodes.RequestCancelled : error.code === "STALE_VERSION" ? LSPErrorCodes.ContentModified : ErrorCodes.InvalidParams, error.code);
      if (error instanceof ToolingError) throw new ResponseError(ErrorCodes.InvalidParams, error.code);
      throw new ResponseError(ErrorCodes.InternalError, "Language operation failed");
    } finally { subscription.dispose(); }
  }
  connection.onInitialize(params => {
    versionedEdits = params.capabilities.workspace?.workspaceEdit?.documentChanges === true;
    return { capabilities: { positionEncoding: "utf-16", textDocumentSync: { openClose: true, change: TextDocumentSyncKind.Full },
      completionProvider: { triggerCharacters: ["."] }, hoverProvider: true, definitionProvider: true, referencesProvider: true,
      renameProvider: versionedEdits, documentFormattingProvider: true }, serverInfo: { name: "nasaq-local", version: "0.1.0" } };
  });
  connection.onDidOpenTextDocument(({ textDocument: item }) => notification(() => {
    if (versions.has(localDocumentUri(item.uri))) throw new DocumentError("INVALID_DOCUMENT");
    documents.open(item.uri, item.version, item.text); versions.set(localDocumentUri(item.uri), item.version); report(item.uri);
  }));
  connection.onDidChangeTextDocument(({ textDocument: item, contentChanges }) => notification(() => {
    if (contentChanges.length !== 1 || "range" in contentChanges[0]) throw new DocumentError("INVALID_DOCUMENT");
    documents.change(item.uri, item.version, contentChanges[0].text); versions.set(localDocumentUri(item.uri), item.version); report(item.uri);
  }));
  connection.onDidCloseTextDocument(({ textDocument: item }) => notification(() => {
    documents.close(item.uri); versions.delete(localDocumentUri(item.uri)); void connection.sendDiagnostics({ uri: item.uri, diagnostics: [] });
  }));
  connection.onCompletion((params, token) => request(params.textDocument.uri, token, record => documents.completion(record.uri, record.version, offset(record.doc, params.position)).map(item => ({
    label: item.label, kind: 2, detail: `${item.input} → ${item.output} · ${item.version}`, textEdit: { range: range(record.doc, item.start, item.end), newText: item.text },
  }))));
  connection.onDefinition((params, token) => request(params.textDocument.uri, token, record => {
    const symbol = documents.definition(record.uri, record.version, offset(record.doc, params.position));
    return symbol ? { uri: record.uri, range: range(record.doc, symbol.definition.start, symbol.definition.end) } : null;
  }));
  connection.onReferences((params, token) => request(params.textDocument.uri, token, record => {
    const symbol = documents.definition(record.uri, record.version, offset(record.doc, params.position));
    return (symbol ? [...(params.context.includeDeclaration ? [symbol.definition] : []), ...symbol.references] : []).map(span => ({ uri: record.uri, range: range(record.doc, span.start, span.end) }));
  }));
  connection.onHover((params, token) => request(params.textDocument.uri, token, record => {
    const value = documents.hover(record.uri, record.version, offset(record.doc, params.position));
    return value ? { contents: { kind: "plaintext" as const, value: value.kind === "variable" ? `${value.name}: ${value.type ?? "unknown"}` : JSON.stringify(value) } } : null;
  }));
  connection.onRenameRequest((params, token) => request(params.textDocument.uri, token, record => {
    if (!versionedEdits) throw new ResponseError(ErrorCodes.InvalidRequest, "Client must support versioned documentChanges");
    const result = documents.rename(record.uri, record.version, offset(record.doc, params.position), params.newName);
    return { documentChanges: [{ textDocument: { uri: record.uri, version: result.version }, edits: result.edits.map(edit => ({ range: range(record.doc, edit.start, edit.end), newText: edit.text })) }] };
  }));
  connection.onDocumentFormatting((params, token) => request(params.textDocument.uri, token, record => documents.format(record.uri, record.version).edits.map(edit => ({ range: range(record.doc, edit.start, edit.end), newText: edit.text }))));
  connection.onShutdown(() => { shutdown = true; documents.dispose(); versions.clear(); });
  connection.onExit(() => process.exit(shutdown ? 0 : 1));
  reader.onClose(() => { documents.dispose(); versions.clear(); });
  connection.listen();
}
