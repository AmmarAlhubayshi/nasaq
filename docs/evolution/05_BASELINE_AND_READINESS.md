# Baseline and readiness — before changes

Fresh npm run quality succeeded: 52 tests without skips, fixed intent 33/33, registered adapter conformance 11/11, production Chromium 20/20 using two workers (13.1s). No new AI smoke evaluation, OS-sandbox audit, microphone test, dependency advisory scan or high-load qualification was performed. Historical higher-browser-concurrency failures remain unresolved.

## Warm microbenchmark

Reproducer: work/evolution-baseline.ts in the workspace (outside application source). Node v24.20.0, Windows; 50 warmups followed by 1000 samples per case, synthetic values. Larger sources add comments, not more semantic steps. Millisecond measurements below are local microbenchmarks, not user latency or throughput.

| Case | P50 ms | P95 ms | P99 ms |
|---|---:|---:|---:|
| Analyze 456 chars | 0.0113 | 0.0267 | 0.0759 |
| Analyze 8651 chars | 0.0270 | 0.0333 | 0.0876 |
| Analyze 28459 chars | 0.0601 | 0.0812 | 0.1237 |
| TaskBatch 0 items | 0.0012 | 0.0014 | 0.0061 |
| TaskBatch 50 items | 0.0069 | 0.0075 | 0.0560 |
| TaskBatch 100 items | 0.0090 | 0.0099 | 0.0493 |

One RSS snapshot: 81.66 MiB. It is neither peak usage nor memory attributed to individual components. No startup/UI/model/concurrent-runtime benchmark and no after measurement exists in this pass. Therefore improvement = not measured, not zero and not an invented percentage. No result cache is proposed to optimize these already small local checks.

## Readiness decision

Ready to review a scoped Intent-to-Spec prototype design; not ready to claim the whole evolution plan implemented, autonomous engineering, deterministic replay, broad sandboxing, 200-case semantic accuracy or production release. Application files were not modified during this audit. Only research/design/knowledge artifacts and an external baseline reproducer were added.

The requested report-before-substantial-change boundary is satisfied by these reports. Next implementation can proceed within the existing development authorization, respecting separate human approval for any future self-modification, user-file repair, installation, execution expansion or external action.
