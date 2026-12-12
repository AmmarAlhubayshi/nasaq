# User problems and opportunities

Date: 2026-11-14. Purposive sample of seven distinct primary GitHub issue reports selected around structured-output correctness, stale state and reproducibility. This is not a random survey, a market prevalence estimate, or reproduction of the upstream bugs. Reporter claims and closed historical issues are evidence of reported experience, not claims that current versions are affected. No user interviews were conducted.

## Evidence ledger

| ID | Source | Reported problem |
|---|---|---|
| S1 | [Ollama #18717](https://github.com/ollama/ollama/issues/18717) | Schema field ordering changes meaning even with schema-valid output |
| S2 | [Ollama #17933](https://github.com/ollama/ollama/issues/17933) | Backend reported as ignoring structured-output constraints |
| S3 | [Ollama #8162](https://github.com/ollama/ollama/issues/8162) | Schema constraints and model prompt awareness differ |
| S4 | [Nx #32865](https://github.com/nrwl/nx/issues/32865) | Flaky browser checks with an existing server reused |
| S5 | [Nx #36619](https://github.com/nrwl/nx/issues/36619) | HTML changes reportedly not reflected in served output |
| S6 | [Nx #8294](https://github.com/nrwl/nx/issues/8294) | Build behavior differs when build cache is disabled |
| S7 | [Pact JS #59](https://github.com/pact-foundation/pact-js/issues/59) | Interactions accumulate in written contract artifacts |

## Problems and proposals

| Problem / beneficiaries | Frequency within sample | Nasaq now / remaining gap | Proposed response | Relative cost/risk | How to measure |
|---|---|---|---|---|---|
| Structured output does not establish fulfilled intent; developers using local models | 3/7 (S1–S3) | Validates limited action/spec, but no clause-level fulfillment/provenance | Reviewed Intent-to-Spec with assumptions, unsupported clauses and acceptance links | Medium; false semantic assurance is high impact | Independent labeled requests; requirement omissions, false acceptance, review effort |
| Fresh state and reproducibility; maintainers debugging builds/tests | 3/7 (S4–S6) | Fresh dedicated test server already implemented; full replay lock absent | Lock specification/artifacts/environment before replay or caching | High; stale or secret-bearing evidence | Identical-environment replay; changed-input/contract/runtime rejection; retention tests |
| Persisted evidence can be mixed between runs; contract consumers/providers | 1/7 (S7) | Trace is per run but no persistent history | Run-scoped evidence model with explicit retention and redaction | Medium; privacy and misattribution | Round-trip export, run IDs, stale evidence and redaction regressions |

The remaining requested problem areas—CSV discovery, general package resolution, broad documentation needs, cross-language onboarding, demand for alternate implementations—were not established by this sample. Mark frequency Unknown rather than invent a number. They remain hypotheses to investigate with actual task observation and a wider issue sample.

## Prioritization

Use Value × observed supporting reports × Strategic Fit ÷ relative implementation cost only as a transparent local heuristic, not a market score. Value/Fit/Cost below are engineering judgments on a 1–5 scale; frequency is limited to this seven-report sample. Overlap is possible and selection bias is substantial.

| Opportunity | Value | Reports | Fit | Cost | Heuristic | Decision |
|---|---:|---:|---:|---:|---:|---|
| Auditable Intent-to-Spec | 5 | 3 | 5 | 3 | 25 | First: directly strengthens the product core |
| Reproducibility/freshness foundation | 4 | 3 | 4 | 4 | 12 | Second: broad state/environment/privacy scope |
| Evidence-linked diagnostics | 4 | 1 | 5 | 2 | 10 | Third: start from existing codes and trace links; frequency proxy is weaker |
| Component Intelligence | 5 | Unknown | 5 | 3 | Not scored | Strategically promising, but capability metadata and usage evidence are missing |

Scores do not measure user counts, revenue, execution speed or correctness. The selected first feature depends on the local code gap as well as the issue sample. No measured improvement is claimed before implementation and a comparable after measurement.
