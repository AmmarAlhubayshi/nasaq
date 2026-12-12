---
title: Editor error recovery — phase 09
tags: [nasaq, editor, validation]
---
# Editor error recovery

`src/editor/recovery.ts` produces a separate `nasaq-editor/1` document containing source regions and diagnostics. It has `executable: false`, no invocation program, and no execution AST. Recognized regions identify local token structure, not semantic validity. Missing expressions are never synthesized. `complete` means strict syntax succeeded, not that component contracts passed.

The tooling snapshot includes this document. On strict syntax failure, the worker displays recovered diagnostics through the existing analysis/result UI. Semantic analysis, formatting and the runner continue to require the ordinary strict parser. An incomplete document cannot authorize execution; the runner independently parses the original source and returns an empty trace for invalid syntax.

## Synchronization and bounds

Recovery recognizes imports, flow/def headers, assignments and return pipelines. After a damaged region it advances to an import/header/statement keyword, a def assignment boundary, a closing brace or EOF. Every failed pass advances or reaches a different boundary. Recovered regions preserve original UTF-16 offsets, including CRLF sources. Stable diagnostic code `EDITOR_EXPECTED_TOKEN` includes an `expected` token list and an Arabic explanation.

Maximums are 12 diagnostics, 256 regions and 8,192 lexical tokens, within the existing 32,768-unit language source limit. The result exposes `limited`; token-budget exhaustion emits `EDITOR_RECOVERY_LIMIT`. Recovery stops at the first lexical failure, such as an unclosed quote, because later boundaries are ambiguous. Unrepresented structural errors, including indentation or a missing flow terminator, retain the strict parser diagnostic when region recovery has no better diagnostic. This is bounded recovery, not exhaustive error reporting, incremental parsing or an LSP.

## Acceptance evidence

Unit tests cover two independent errors with expected tokens at original lines, recognition after both errors, import/header/def synchronization, CRLF, invalid indentation/quotes, diagnostic and work limits, and every single-character deletion of a representative source. A runner test proves invalid source produces zero executed steps. Chromium coverage opens the diagnostics tab and checks that both errors are visible while execution is disabled.

The first browser regression incorrectly looked for the second diagnostic while the output tab was active. Corrected the test to open Diagnostics, matching the actual user path; application behavior was not changed to satisfy that assertion.

Final local check, 2026-11-16: `npm run ci:verify` passed with 112/112 unit/integration tests, 41/41 production Chromium tests, 33/33 intent cases and all 11 cold adapter checks. No skipped, flaky or cancelled tests in the final run. TypeScript and production build passed. This is local Windows evidence; hosted GitHub CI and human usability checks remain pending from earlier stages. The code-only graph was refreshed: 139 files, 476 nodes, 1,456 edges, zero model tokens; generated graph files remain excluded from Git. Obsidian rendering was not inspected in the application.

Related: [[versioned-editor-analysis]] · [[architecture]] · [Execution plan](../evolution/08_NEXT_30_EXECUTION_PROMPTS.md).
