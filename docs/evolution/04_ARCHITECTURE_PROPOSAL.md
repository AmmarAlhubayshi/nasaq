# Proposed first feature: auditable Intent-to-Spec

Status: design for review before substantial implementation. Problem: a syntactically valid template selection does not show whether each user requirement was retained, rejected, inferred or left unknown. Users need to review what Nasaq understood before code changes or execution.

## Smallest useful outcome

Extend the existing intent proposal, not build a new editor. Keep the Task blueprint and existing flow examples. A single review draft connects Natural, Guided and Expert views to the existing AppSpec/flow analysis. Existing endpoints/CLI retain compatibility. No generalized execution planner, registry marketplace, cache, agent framework or learning database is introduced.

Proposed draft fields:

```
format: nasaq-intent-draft/1
id, revision, createdAt, producer(mode/model-if-used)
originalIntent: transient; not retained in a new log by default
requirements[]: id, source span, disposition, reason, proposed verification
goal, input requirements, outputs
assumptions[], constraints[], missing information[], conflicts[]
candidate: existing AppSpec OR existing flow example ID
components[]: resolved identity/version and registry evidence, or unresolved
acceptance[]: criterion, linked requirement IDs, check status=not-run
limitations[], reviewNeeded[]
state: proposed | needs-clarification | unsupported | validated
```

Disposition: supported / unsupported / needs-clarification / assumed. A source span must reference actual text; models cannot invent it. An assumption cannot be relabeled as an explicit requirement. Do not use a numeric model-confidence score. Store timestamps and provenance as metadata, not proof.

## Data path

Existing rules or opt-in Ollama → bounded draft builder → structural validation → existing spec/contract analyzer → read-only registry resolution → progressive review → explicit adoption into current source/spec. Execution remains the existing separately initiated operation. This slice creates no new file-write or execution endpoint.

Read registry/schema metadata from current modules; mark permissions, licensing, performance and alternate solutions Unknown when absent. Never infer capabilities from names alone or fabricate CSV/tax/auth components. In particular, a request to add tax cannot be fulfilled merely by loading the existing discount/receipt demo.

## Proposed file boundary and sequence

1. Define draft types/validator under src/core; bounded arrays/text, source-span checks, explicit unknowns. Add invalid-span, fabricated capability, omitted unsupported requirement and malformed-model regressions before implementation.
2. Add a builder around current intent results and existing AppSpec/analysis. Preserve current callers; no replacement of the parser/runtime.
3. Add an optional read-only draft endpoint using the current loopback guards. Do not change /api/run or accept commands/paths.
4. Extend AppBuilder review with requirement dispositions and expandable assumptions/acceptance. Keep advanced code/spec editing; revision changes invalidate the draft and delayed responses.
5. Extend the existing evaluator with separately reviewed semantic cases. Begin with a small hand-reviewed pilot, then grow toward 200 meaningful cases with development/holdout separation. No model calls in ordinary regression tests.
6. Verify existing quality, new API/UI/security regressions, same-task latency and review effort. Update knowledge and report measured changes before any second feature.

## Definition of Done

- A supported request yields a draft whose candidate passes the existing validator and whose source references exist.
- Ambiguous, contradictory, missing-data and unsupported requests cannot appear ready for execution.
- Every externally claimed fulfilled requirement has a reviewable evidence/check link; Unknown remains visible.
- No automatic execution, new retained raw prompt/trace log, authority-changing model field or self-repair path.
- Source edits invalidate previous approval/review; stale network responses cannot restore it.
- Existing examples, syntax and CLI still pass; hostile output/extra fields/size limits have failure tests.
- Same-hardware before/after measurements are recorded. No performance improvement or semantic-accuracy claim from parser microbenchmarks.
- Independent review is requested for the implementation and remaining findings are disclosed. This audit itself is not that review.

## Risks and deferred work

Complete semantic extraction cannot be guaranteed by a schema. Independently labeled cases and human review remain necessary. Exact artifact/environment locks precede replay/cache; redaction precedes failure memory; capability metadata precedes ranking; independent isolation review precedes expanded untrusted execution. Do not auto-apply improvements or regenerate user projects.
