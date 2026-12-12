import test from "node:test";
import assert from "node:assert/strict";
import { examples } from "../src/core/examples.ts";
import { analyze } from "../src/core/analyze.ts";
import { AnalysisClient } from "../src/editor/analysis-client.ts";
import { checkEditorInput, createAnalysisProcessor, REGISTRY_REVISION, type AnalysisRequest } from "../src/editor/analysis.ts";
test("input validation reuses source analysis and matches canonical server diagnostics", () => {
  const processSource = createAnalysisProcessor();
  let version = 0;
  for (const example of examples) {
    const first = processSource({ version: ++version, registry: REGISTRY_REVISION, source: example.source });
    const second = processSource({ version: ++version, registry: REGISTRY_REVISION, source: example.source });
    assert.strictEqual(first.snapshot, second.snapshot);
    for (const input of [example.input, null, {}, { customer: "صحيح", amount: "خاطئ" }, undefined]) {
      assert.deepEqual(checkEditorInput(first.snapshot!, input), analyze(example.source, input));
    }
  }
});
test("client coalesces changes, rejects out-of-order versions and closes resources", () => {
  const sent: AnalysisRequest[] = [], received: string[] = [];
  let terminated = 0;
  const service = new AnalysisClient({ postMessage: request => sent.push(request), terminate: () => terminated++ }, source => received.push(source), () => assert.fail("unexpected worker failure"));
  const processSource = createAnalysisProcessor();
  const source = examples[1].source;
  service.request(source);
  service.request(source + "\n# intermediate");
  service.request(source + "\n# latest");
  assert.equal(sent.length, 1);
  const firstResponse = processSource(sent[0]);
  service.receive({ ...firstResponse, version: 999 });
  assert.equal(received.length, 0);
  service.receive(firstResponse);
  assert.equal(sent.length, 2);
  assert.ok(sent[1].source.endsWith("# latest"));
  service.receive(processSource(sent[0]));
  assert.equal(received.length, 0);
  service.receive(processSource(sent[1]));
  assert.deepEqual(received, [source + "\n# latest"]);
  service.close();
  service.close();
  service.receive(processSource(sent[1]));
  assert.equal(service.request(source), false);
  assert.equal(terminated, 1);
});
test("worker failures clear pending work; mismatched registry never yields a snapshot", () => {
  let failures = 0, terminated = 0;
  const processSource = createAnalysisProcessor();
  assert.equal(processSource({ version: 1, registry: "old", source: examples[0].source }).failed, true);
  let message: AnalysisRequest;
  const service = new AnalysisClient({ postMessage: request => { message = request; }, terminate: () => terminated++ }, () => assert.fail("unexpected result"), () => failures++);
  service.request(examples[0].source);
  service.request(examples[1].source);
  service.receive({ ...message!, failed: true });
  service.fail();
  assert.equal(failures, 1);
  assert.equal(terminated, 1);
  assert.equal(service.request("new"), false);
});
