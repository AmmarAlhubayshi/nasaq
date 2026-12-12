import { createToolingSnapshot, applyEdits, formatSource, hoverAt, renameVariable, type TextEdit } from "../core/tooling.ts";
import { completeAt } from "../core/completion.ts";
type Snapshot = ReturnType<typeof createToolingSnapshot>;
interface Document { uri: string; version: number; text: string; snapshot?: Snapshot; pending: Set<AbortController> }
export class DocumentError extends Error {
  constructor(public code: "INVALID_DOCUMENT" | "NOT_OPEN" | "STALE_VERSION" | "DOCUMENT_LIMIT" | "CANCELLED", message = code) { super(message); }
}
export const DOCUMENT_LIMITS = { open: 16, pending: 32, source: 32769 } as const;
export function localDocumentUri(uri: string) {
  try {
    if (typeof uri !== "string" || uri.length > 2048) throw 0;
    const url = new URL(uri);
    decodeURIComponent(url.pathname);
    if (!["file:", "untitled:"].includes(url.protocol) || url.host || url.search || url.hash || !url.pathname || url.username || url.password) throw 0;
    // Windows drive paths identify the same file regardless of spelling/case.
    return url.protocol === "file:" && /^\/[A-Za-z]:\//.test(url.pathname) ? url.href.toLowerCase() : url.href;
  } catch { throw new DocumentError("INVALID_DOCUMENT"); }
}
/** Bounded in-memory source service. Never reads files or authorizes component execution. */
export class DocumentService {
  private documents = new Map<string, Document>();
  get stats() { return { open: this.documents.size, pending: [...this.documents.values()].reduce((n, d) => n + d.pending.size, 0) }; }
  private validate(version: number, text: string) {
    if (!Number.isSafeInteger(version) || version < 0 || typeof text !== "string" || text.length > DOCUMENT_LIMITS.source) throw new DocumentError("INVALID_DOCUMENT");
  }
  private current(uri: string, version: number) {
    const doc = this.documents.get(localDocumentUri(uri));
    if (!doc) throw new DocumentError("NOT_OPEN");
    if (doc.version !== version) throw new DocumentError("STALE_VERSION");
    return doc;
  }
  private abort(doc: Document) { for (const controller of doc.pending) controller.abort(); doc.pending.clear(); }
  open(uri: string, version: number, text: string) {
    uri = localDocumentUri(uri); this.validate(version, text);
    if (this.documents.has(uri)) throw new DocumentError("INVALID_DOCUMENT");
    if (this.documents.size >= DOCUMENT_LIMITS.open) throw new DocumentError("DOCUMENT_LIMIT");
    this.documents.set(uri, { uri, version, text, pending: new Set() });
  }
  change(uri: string, version: number, text: string) {
    this.validate(version, text);
    const doc = this.documents.get(localDocumentUri(uri));
    if (!doc) throw new DocumentError("NOT_OPEN");
    if (version <= doc.version) throw new DocumentError("STALE_VERSION");
    this.abort(doc);
    if (doc.text !== text) doc.snapshot = undefined;
    doc.text = text; doc.version = version;
  }
  close(uri: string) {
    const key = localDocumentUri(uri), doc = this.documents.get(key);
    if (doc) { this.abort(doc); this.documents.delete(key); }
  }
  dispose() { for (const doc of this.documents.values()) this.abort(doc); this.documents.clear(); }
  read(uri: string, version: number) {
    const doc = this.current(uri, version);
    return { uri: doc.uri, version: doc.version, text: doc.text };
  }
  snapshot(uri: string, version: number) {
    const doc = this.current(uri, version);
    return doc.snapshot ??= createToolingSnapshot(doc.text);
  }
  completion(uri: string, version: number, offset: number) { return completeAt(this.current(uri, version).text, offset); }
  definition(uri: string, version: number, offset: number) {
    return this.snapshot(uri, version).symbols.find(s => [s.definition, ...s.references].some(p => p.start <= offset && offset < p.end)) ?? null;
  }
  hover(uri: string, version: number, offset: number) { return hoverAt(this.current(uri, version).text, offset); }
  rename(uri: string, version: number, offset: number, name: string) {
    const doc = this.current(uri, version);
    return { uri: doc.uri, version, ...renameVariable(doc.text, offset, name) };
  }
  format(uri: string, version: number) {
    const doc = this.current(uri, version);
    return { uri: doc.uri, version, edits: [{ start: 0, end: doc.text.length, text: formatSource(doc.text) }] };
  }
  apply(uri: string, version: number, nextVersion: number, edits: TextEdit[]) {
    const text = applyEdits(this.current(uri, version).text, edits);
    this.change(uri, nextVersion, text);
  }
  /** Cancellation is cooperative: bounded synchronous parsing cannot be preempted mid-call. */
  async request<T>(uri: string, version: number, signal: AbortSignal | undefined, work: (document: Readonly<{ uri: string; version: number; text: string }>, signal: AbortSignal) => T | Promise<T>): Promise<T> {
    const doc = this.current(uri, version);
    if (this.stats.pending >= DOCUMENT_LIMITS.pending) throw new DocumentError("DOCUMENT_LIMIT");
    const controller = new AbortController(), cancel = () => controller.abort();
    signal?.addEventListener("abort", cancel, { once: true });
    if (signal?.aborted) cancel();
    doc.pending.add(controller);
    const check = () => {
      if (controller.signal.aborted) throw new DocumentError("CANCELLED");
      if (this.current(uri, version) !== doc) throw new DocumentError("STALE_VERSION");
    };
    try {
      await Promise.resolve(); check();
      const result = await work(this.read(uri, version), controller.signal);
      check(); return result;
    } finally { signal?.removeEventListener("abort", cancel); doc.pending.delete(controller); }
  }
}
