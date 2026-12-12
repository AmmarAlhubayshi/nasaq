import test from "node:test";
import assert from "node:assert/strict";
import {
  buildIntentDraft,
  createIntentDraft,
} from "../src/server/intent-draft.ts";
import { interpretIntent, type IntentResult } from "../src/core/intent.ts";

test("draft preserves exact source and separates validated candidate from unverified requirements", async () => {
  const intent = '  أنشئ تطبيق مهام باسم "مشروعي"  ';
  const draft = await createIntentDraft({ intent });
  assert.equal(draft.state, "proposed");
  assert.equal(
    draft.requirements[0].text,
    intent.slice(
      draft.requirements[0].source.start,
      draft.requirements[0].source.end,
    ),
  );
  assert.equal(draft.requirements[0].granularity, "verbatim-request");
  assert.equal(draft.assessment.candidateStructure, "passed");
  assert.equal(draft.assessment.requirementCoverage, "not-evaluated");
  assert.equal(draft.execution, "not-performed");
  assert.equal(draft.approval, "not-granted");
  assert.ok(draft.acceptance.every((item) => item.status === "not-run"));
  assert.equal(draft.candidate?.kind, "app");
  if (draft.candidate?.kind === "app")
    assert.equal(draft.candidate.spec.app.title, "مشروعي");
  const again = await createIntentDraft({ intent });
  assert.equal(again.contentHash, draft.contentHash);
  assert.notEqual(again.id, draft.id);
});
test("clarification and unsupported features never acquire a candidate or execution authority", async () => {
  for (const [intent, state] of [
    ["أنشئ تطبيق", "needs-clarification"],
    ["أنشئ تطبيق مهام مع دفع", "unsupported"],
  ]) {
    const draft = await createIntentDraft({ intent });
    assert.equal(draft.state, state);
    assert.equal(draft.candidate, null);
    assert.equal(draft.components.length, 0);
    assert.equal(draft.approval, "not-granted");
  }
});
test("flow components come from analyzed registry evidence without pretending runtime checks", async () => {
  const draft = await createIntentDraft({ intent: "اربط اللغات الخمس" });
  assert.deepEqual(
    draft.components.map((c) => c.language),
    ["typescript", "javascript", "c", "cpp", "python"],
  );
  assert.ok(
    draft.components.every(
      (c) => c.version === "1.0.0" && c.runtime === "not-checked",
    ),
  );
});
test("draft boundary rejects arbitrary paths, commands, malformed candidates and engines", async () => {
  for (const body of [
    null,
    [],
    { intent: "س", command: "run" },
    { intent: "س", engine: "remote" },
    { intent: "x".repeat(2001) },
  ])
    await assert.rejects(createIntentDraft(body));
  const result = interpretIntent("أنشئ تطبيق مهام");
  assert.throws(() =>
    buildIntentDraft("س", {
      ...result,
      status: "supported",
      target: "flow",
      exampleId: "made-up",
    } as unknown as IntentResult),
  );
  assert.throws(() =>
    buildIntentDraft("س", {
      status: "supported",
      mode: "local-ai",
      target: "app",
      spec: {},
    } as unknown as IntentResult),
  );
});

test("engine must be a string rather than a coercible array or object", async () => {
  for (const engine of [["local-ai"], ["local-rules"], { name: "local-ai" }])
    await assert.rejects(
      createIntentDraft({ intent: "أنشئ تطبيق مهام", engine }),
    );
});
