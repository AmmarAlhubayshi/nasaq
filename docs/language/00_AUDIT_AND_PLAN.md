# Language engineering audit — before compiler changes

2026-11-14. Inspected parser.ts, python-form.ts, analyze.ts, types.ts, registry/contracts, runner and language tests; consulted the existing code-only graph and confirmed important relationships in source. No application-source change preceded this audit. The external work/ baseline tool only read the old parser and saved its seven existing example programs as a compatibility reference.

Actual chain: source → optional def text rewrite → tokenize inside parser → directly lowered Program/Step → independent semantic/type analysis → sequential runner. use, one typed parameter, direct call assignments, return and unary left-to-right pipes work. def is a small indentation front-end, not Python execution. Nested object/array contracts validate data; optional/union/generic types, integer/null schema keywords, general expressions, branching, loops and user function calls do not exist.

The supplied example lacks body indentation. Its four-space form is valid; the literal unindented form is invalid under current rules. That rejection is retained. The existing semantic analyzer and runtime boundary will be reused.

Gaps: tokens only have lines; rewrite changes character offsets; AST is absent; parser also lowers pipes; errors lack spans/columns; quoted keyword strings may compare equal to keyword values accidentally. No Nasaq formatter, LSP, context completion or version migration engine exists. UI highlighting is not a language server.

## Selected slice and acceptance

1. Publish NASAQ_LANGUAGE_SPEC.md and EBNF for implemented syntax only.
2. Extract lexer with original UTF-16 source spans and bounded input.
3. Parse an explicit AST from original source; reuse indentation validation without parsing rewritten text.
4. Lower AST to the exact existing Program/Step representation in a separate module. Reuse analyze.ts for names/types and runner for execution.
5. Add source spans/categories to diagnostics without renumbering existing codes, and a read-only CLI ast command.
6. Golden-compare all seven existing examples to pre-change IR; test valid def, indentation rejection, span integrity, malformed/quoted tokens, type/semantic errors, deterministic mutations and limits. Run full quality and paired parser baseline.

This slice does not implement a formatter, LSP, lint configuration or new expression/type syntax. They remain later stages after conformance. AST is a bounded syntax tree, not a lossless CST or proof of semantic validity. New tooling consumes spans from the original source; it must not treat rewritten offsets as original locations.

## Baseline

Node v24.20.0/Windows, 50 warmups then 1000 samples per size, old parse only. Comment padding changes length, not semantic complexity. P50/P95/P99 ms: 456 chars 0.0089/0.0163/0.0747; 8651 chars 0.0174/0.0218/0.0659; 28459 chars 0.0411/0.0546/0.1093. No new runtime or model benchmark is inferred from these values.
