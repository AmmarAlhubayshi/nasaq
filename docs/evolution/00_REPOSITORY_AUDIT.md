# Repository reality audit — 2026-11-14

Status: baseline snapshot written before substantial application changes. Initially consolidated three briefs; five subsequent briefs are mapped in 06_MASTER_ENGINEERING_ROADMAP.md. No new platform feature, dependency, model call, automatic repair or permission change was introduced in the audit phase itself. The later bounded prototype is reported separately.

## Scope and evidence

Inventoried source, templates, components, scripts, configuration, tests and knowledge notes, then inspected the intent, app generation, analysis, registry, execution, transport and WASM boundaries. Dependencies/build output/user data were excluded from source review. Consulted the existing code-only Graphify graph (290 nodes/689 links); confirmed relevant relationships in source. This is a focused engineering audit, not a full security certification or a line-by-line review of every dependency.

The repository is initialized but source remains uncommitted; no fabricated base/head revisions are used. Relevant boundaries:

| Boundary | Actual source | State |
|---|---|---|
| Natural commands | src/core/intent.ts | Bounded command vocabulary; supported/clarify/unsupported |
| Local model | src/server/local-ai.ts | Loopback Ollama; limited action/title/message; output validation |
| Application spec | src/build/spec.ts, validate-spec.ts | Single local-crud@1 Task blueprint |
| Proposal review | src/web/AppBuilder.tsx | Explicit adoption; revision check discards stale responses |
| Language/analysis | src/core/parser.ts, python-form.ts, analyze.ts | One flow, calls and return pipelines, nominal contracts |
| Registry | src/core/adapter-manifests.ts, registry.ts | Eleven fixed bundled components, exact versions, frozen resolved entries |
| Runtime | src/server/runner.ts, runtime.ts, process.ts | Sequential execution; cancellation/time/output limits; actual traces |
| Restricted WASM | src/server/wasm.ts, wasm-worker.mjs | Import-free numeric target; limits; separate worker |
| Generator | src/build/generate.ts | Exclusive new-directory creation; no automatic output execution |

## Implemented versus proposed

Six source languages and a WASM target are exercised by real tests. Nested object/array contracts, version pins, diagnostics, app planning/export, voice opt-in UI, draft persistence and Arabic navigation exist. The eight role reports remain deterministic checks. Local intent AI does not turn them into independent agents.

Missing: requirement-level provenance, conflict classification, a shared review specification for natural/guided/expert modes, capability-based component discovery, permission/license/dependency attestations per adapter, persistent replay manifests, version diffs, change impact, redacted failure memory, measured alternative ranking, approval-bound repair diffs and autonomous learning. Existing trace and code graph are partial foundations, not completed versions of those features.

## Fresh verification

Ran npm run quality once in this audit: successful exit, 52 unit/integration tests without skips, 33/33 fixed intent cases, conformance for all 11 registered components, and 20 Chromium tests using two workers in 13.1 seconds. Browser setup built production through TypeScript/Vite before serving on dedicated port 4318. No fresh model-accuracy claim: evaluate:ai was not rerun. Historical local model smoke evidence remains two model decisions plus one deterministic clarification.

## Gaps and risks that matter first

1. IntentResult stores a template choice or app spec, not an auditable list of requested requirements, assumptions, unknowns and acceptance criteria. Model syntax validity does not establish semantic fulfillment.
2. RunResult/sourceHash includes source and input; it is not a full lock of contract definitions, executable hashes, runtime versions and settings. Do not use it as a complete replay/cache identity.
3. Trace/export contains actual input/output values. Do not feed it automatically into learning/failure-history storage; privacy policy and opt-in retention must precede that.
4. Process workers retain the user's OS privileges. Reduced environments and deadlines do not enforce filesystem/network denial. WASM restrictions apply only to its narrow target.
5. Adapter metadata lacks verified license, dependencies, capabilities, per-adapter test evidence and immutable build provenance. Unknown must remain unknown.
6. Quality has strong current regression coverage but no coverage percentage, broad semantic benchmark, independent security review or high-load reliability proof. Two-worker success does not resolve the recorded higher-concurrency issue.
7. There is no execution-result cache, durable scheduler or self-modification path to optimize. Adding those now would create new correctness/security obligations.

One UI monolith and duplicated display examples deserve later maintenance attention, but a rewrite would not address the user's core intent-to-outcome gap. Keep working components and compatibility.

## Decision

Top opportunities: auditable Intent-to-Spec, reproducibility/privacy foundation, and evidence-linked diagnostics. Start only the first, extending the current intent/spec pipeline. See 04_ARCHITECTURE_PROPOSAL.md. Reports are complete; application implementation has deliberately not begun before this report.
