import test from "node:test";
import assert from "node:assert/strict";
import { DocumentService, DOCUMENT_LIMITS } from "../src/editor/documents.ts";
const source = 'use typescript "numbers" as n; flow x(v: Order) { let r = n.prepare(v); return r; }';
const a = "file:///C:/workspace/a/main.nasq", b = "file:///C:/workspace/b/main.nasq";
test("same filenames remain separate; stale changes and edits cannot replace a newer source", () => {
  const service = new DocumentService();
  service.open(a, 7, source); service.open(b, 1, source.replace('let r', 'let q').replace('return r', 'return q'));
  const edit = service.rename(a, 7, source.lastIndexOf("r;"), "ready");
  service.change(a, 8, source + "\n# newer");
  assert.throws(() => service.apply(a, edit.version, 9, edit.edits), { code: "STALE_VERSION" });
  assert.throws(() => service.change(a, 7, source), { code: "STALE_VERSION" });
  assert.ok(service.read(a, 8).text.endsWith("# newer"));
  assert.equal(service.snapshot(b, 1).symbols[1].name, "q");
  assert.equal(service.read(a.toUpperCase().replace("FILE:", "file:"), 8).version, 8);
  service.dispose(); assert.deepEqual(service.stats, { open: 0, pending: 0 });
});
test("cancel, change, close and reopen never deliver a stale asynchronous result", async () => {
  const service = new DocumentService(); service.open(a, 1, source);
  const controller = new AbortController();
  const cancelled = service.request(a, 1, controller.signal, () => assert.fail("cancelled task ran")); controller.abort();
  await assert.rejects(cancelled, { code: "CANCELLED" });
  let release!: () => void;
  const active = service.request(a, 1, undefined, async () => { await new Promise<void>(resolve => release = resolve); return "obsolete"; });
  await Promise.resolve(); service.close(a); service.open(a, 1, "new"); release();
  await assert.rejects(active, { code: "CANCELLED" });
  assert.deepEqual(service.stats, { open: 1, pending: 0 });
  for (let version = 2; version <= 500; version++) {
    const pending = service.request(a, version - 1, undefined, () => "old");
    service.change(a, version, source);
    await assert.rejects(pending, { code: "CANCELLED" });
  }
  service.dispose(); assert.deepEqual(service.stats, { open: 0, pending: 0 });
});
test("document and URI bounds reject remote resources and unlimited state", () => {
  const service = new DocumentService();
  for (const uri of ["https://example.com/code", "file://server/private", "file:///C:/code?token=secret", "file:///bad%ZZ"]) assert.throws(() => service.open(uri, 1, source), { code: "INVALID_DOCUMENT" });
  for (let i = 0; i < DOCUMENT_LIMITS.open; i++) service.open(`untitled:nasaq-${i}`, 1, source);
  assert.throws(() => service.open(a, 1, source), { code: "DOCUMENT_LIMIT" });
  service.dispose();
});
