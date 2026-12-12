# Verification record

Latest phase-two preview: [generator verification](docs/knowledge/quality/phase-2-verification.md). Current expanded suite: 27 unit/runtime/template tests and 11 Chromium/browser tests passed; production build passed. A readiness wait timed out during simultaneous build/unit/browser load, then the complete browser suite passed alone; the environmental cause remains unproven and is documented.

Latest retest and fixes: [14 November 2026 detailed report](docs/knowledge/quality/retest-2026-11-14.md). Current results: 15 unit/runtime tests, 10 browser/HTTP tests, 7 separate production checks, and 9 router tests passed. The historical record below describes the initial build, not the expanded current suite.

Review date: 14 November 2026 (Asia/Riyadh).

## Passed

- `npm test`: 15 language/runtime tests, all passed, zero skipped on this machine. Includes real TypeScript, JavaScript, Python, C and C++ execution.
- `npm run test:browser`: 7 Chromium browser/HTTP tests, all passed. Includes stale evidence, draft persistence, mobile navigation, closed-drawer keyboard isolation, refresh failure/recovery and cross-origin/malformed/oversized API requests.
- `npm run build`: TypeScript strict check and Vite production build passed.
- `npm audit --omit=dev --audit-level=high`: zero reported vulnerabilities at check time. This is not a code security audit.
- Five-language smoke output for amount 120: value 260, squared 67600, positive true.
- Desktop 1440px and mobile 390px screenshots inspected; measured document widths match viewports.
- Fresh frontend review: two material findings fixed and regression-tested; final verdict passed for those findings.
- Impeccable mechanical detector returned no findings; 21st review had no errors/warnings, only token suggestions. External 21st retrieval unavailable because no login; no retrieved component is claimed.
- Code-only local Graphify graph built, zero model tokens. Generated graph and project tools ignored by Git.

## Limits and unresolved observations

- No live microphone/provider test was performed. Text fallback, opt-in consent and unavailable-provider UI are implemented; actual recognition depends on browser support and permissions.
- Eight roles are deterministic local reports. No LLM provider, independent autonomous AI team, general free-form code generation, or measured superiority to Claude is implemented.
- Process time/output guards do not provide OS isolation. No production or multi-user security claim is made.
- A slow initial start of newly compiled native workers caused an early failed run. Direct isolated invocations and subsequent suites passed; the initial environmental cause was not established.
- Graphify reports six code files with no extracted symbols (mostly top-level worker/test/bootstrap code). The structural graph is partial and does not establish dynamic cross-process relationships.
- No deployment or external indexing was performed. C/C++ binaries are Windows-specific and excluded from source control/archive; rebuild them on another machine.
