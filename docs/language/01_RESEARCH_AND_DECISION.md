# Language-tooling research and decision

2026-11-14. Primary documentation and repository metadata were inspected; no external code copied or dependency installed. This is a design comparison, not an execution/benchmark audit of ten projects. Metadata license labels are not full license clearance for all files or dependencies.

| Reference | Inspected primary evidence | Relevant idea / decision for this slice |
|---|---|---|
| [Tree-sitter](https://tree-sitter.github.io/tree-sitter/creating-parsers/3-writing-the-grammar.html) | Official grammar guide; repo metadata MIT | Syntax constructs should correspond to recognizable tree nodes. A generated/incremental parser is deferred while the grammar is small. |
| [ANTLR](https://github.com/antlr/antlr4) | Official repository; BSD-3-Clause metadata | Grammar-driven tooling is a candidate for future growth, but a generator/runtime is unnecessary for the current bounded language. |
| [Pest](https://pest.rs/book/) | Official PEG guide; Apache-2.0 metadata | Explicit grammar and operator semantics, not a Rust parser dependency in the TypeScript client. |
| [Chumsky](https://docs.rs/chumsky/latest/chumsky/) | Library docs including recovery; MIT metadata for zesterer/chumsky | Error recovery is a later tooling task. The named GitHub repo reports archived; do not adopt that repository without reviewing current upstream/provenance. |
| [rust-analyzer](https://rust-analyzer.github.io/book/contributing/syntax.html) | Official syntax design guide, explicitly historical; Apache-2.0 metadata | Separate syntax from semantics and lowering. Its lossless/resilient tree architecture is inspiration, not implemented equivalence in Nasaq. |
| [TypeScript](https://github.com/microsoft/TypeScript) | Installed official typescript.d.ts TextRange/Node declarations and repo metadata Apache-2.0 | Original source ranges are tooling data. A guessed remote types.ts path returned 404 and is not counted as inspected current source. Reuse the existing TS toolchain only. |
| [Prettier](https://prettier.io/docs/rationale) | Official correctness rationale; MIT metadata | A future Nasaq formatter must preserve behavior; it is not implemented merely because Prettier formats the implementation's TypeScript. |
| [Ruff](https://docs.astral.sh/ruff/formatter/) | Official formatter documentation; MIT metadata | Formatter/linter are distinct tools; do not introduce both as placeholders. |
| [Z3](https://microsoft.github.io/z3guide/docs/logic/intro/) | Official guide; repository license metadata NOASSERTION | Solver-based proofs are optional future work. No Z3 dependency or formal-verification claim is made; inspect actual licenses before any reuse. |
| [LLVM](https://llvm.org/docs/LangRef.html) | Official language reference; metadata NOASSERTION | An IR should serve execution needs. Preserve Nasaq's existing small invocation IR; do not add LLVM to compose already compiled components. |

The selected approach keeps a handwritten bounded parser, extracts a lexer and AST/lowering modules, and retains the independent semantic checker. The EBNF, specification and golden corpus make that choice reviewable. Cost is additional source metadata and small measured overhead, not a new runtime, native toolchain or parser framework. Formatter/LSP/type-system expansion require later specifications and conformance gates.
