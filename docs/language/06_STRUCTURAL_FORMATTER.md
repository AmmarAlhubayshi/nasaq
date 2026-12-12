# Phase 08 — structural source formatting

The formatter uses the existing lexer plus a lossless inventory of code, whitespace and comments (`lexWithTrivia`). It accepts the current `flow` and `def` grammar. It does not correct invalid syntax or resolve component contracts.

Rules:

- Imports, statements, return and pipe stages start separate lines. Flow bodies use two spaces; def bodies use four. Pipe stages use twice the body indentation.
- Keep optional semicolons, raw string spelling, raw comment text and their order. An inline comment stays after its preceding code; a comment interrupting an expression can keep a continuation line.
- Normalize spacing around punctuation; preserve at most one empty line between structural boundaries or comments.
- Use the first source line-ending style (LF or CRLF). End with one newline, except an EOF comment ending in a bare CR, whose exact bytes are preserved.
- Refuse invalid syntax and output exceeding 32,768 UTF-16 units. Never truncate or return a partial edit.

Before returning, parse the result and compare the entire invocation IR except import/step line metadata. Also compare every non-whitespace lexeme, including raw comments and strings. Source locations may change deliberately. No language version change is required.

The existing editor preview requires explicit Apply and supports Undo to the exact original source. Editing the source invalidates a pending preview. CLI `format` prints a proposed source; `format --check` reports differences without writing. No format-on-save, selection formatting, configurable width or LSP is implemented.

Validation covers exact layout, idempotence, Arabic comments, LF/CRLF, comments inside def expressions, lossless reconstruction and source-limit expansion. The legacy corpus keeps its original golden IR; tests compare executable fields and semantic diagnostics while excluding only source locations. Browser coverage checks preview, apply, exact undo and stale-preview invalidation. See local CI metadata in `ci-results/summary.json` after running `npm run ci:verify`; generated reports are excluded from the source archive.

Implementation: `src/core/formatter.ts`, `src/core/lexer.ts`, `src/core/tooling-error.ts`. Revert through a reviewed source diff; formatting does not overwrite project files automatically.

## Local evidence — 2026-11-14

Final `npm run ci:verify`: passed, 107/107 unit/integration tests, 33/33 intent cases, 40/40 production Chromium tests, and all 11 cold adapter checks (7 runtime targets). No skipped/cancelled tests or configured retries. TypeScript and production build passed. The legacy corpus also retains semantic validity, output types and diagnostic content, excluding changed source positions. A separate real TypeScript execution returned the same `{ "value": 42 }` before and after formatting.

Earlier full browser runs failed when a Chromium target crashed during source fill in the guide/undo test. That test then passed alone, followed by the complete strict run passing. The crash cause remains unconfirmed; it was not fixed by changing timeouts or assertions. These are local Windows/Chromium results, not a hosted CI run or proof of stability in every browser.

Refreshed local code-only graph: 136 files, 466 nodes, 1,416 edges; no model extraction. Golden fixture files were not regenerated.
