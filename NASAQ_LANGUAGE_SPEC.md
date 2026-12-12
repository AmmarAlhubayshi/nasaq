# Nasaq Language Specification

Version: `nasaq-language/0.2`, accepting existing 0.1 source. Implemented flow-language reference, 2026-11-14. The separate application-specification DSL (`nasaq-app/1`) is outside this document. `nasaq-ast/1` is an experimental tooling format, not a new source-language directive or a promise of compatibility across future AST revisions.

## Identity and philosophy

Nasaq composes trusted registered capabilities across languages. Users may start with ordinary words in the platform; this specification defines the inspectable source form. Simplicity means explicit, reviewable behavior, not guessing away missing requirements. This is not Python, JavaScript, a general-purpose language or an AI parser fallback.

## Lexical rules

- Source limit: 32768 JavaScript UTF-16 code units. CLI text files have an additional 64KB byte limit. Positions use half-open UTF-16 offsets; lines/columns are one-based. LF starts a new line; CRLF works. A bare CR is lexical whitespace, not a separate newline.
- Identifiers: ASCII `[A-Za-z_][A-Za-z_0-9]*`, case-sensitive. Keywords are contextual bare words; quoted keyword strings are never accepted as keyword tokens. There is no global reserved-name ban in this version.
- Component references are double-quoted strings. Quote, backslash and LF are not allowed inside the string; escapes/multiline strings are unsupported. Non-ASCII text may occur in strings/comments, but identifier names remain ASCII.
- Whitespace is skipped. `//` or `#` outside a string comments to LF/EOF. Comments are not executable and are not retained in the AST. No lossless-formatting claim is made.
- Punctuation: `{ } ( ) : = . ;`, pipeline `|>` and output-annotation token `->`. Numbers, commas, arithmetic operators and expression literals are not part of the flow grammar.

## Grammar and statements

Normative grammar: [src/core/grammar.ebnf](src/core/grammar.ebnf), with the layout and resource restrictions below. The hand-written parser is checked against conformance examples; the EBNF is not a parser generator.

```nasq
use typescript "numbers@1.0.0" as numbers
use javascript "adjust@1.0.0" as adjust

flow simple(order: Order) {
  let value = numbers.prepare(order)
  return value |> adjust.apply
}
```

Equivalent supported indentation form:

```nasq
use typescript "numbers@1.0.0" as numbers
use javascript "adjust@1.0.0" as adjust

def simple(order: Order):
    value = numbers.prepare(order)
    return value |> adjust.apply
```

One definition per file, exactly one typed parameter, zero or more imports and assignments followed by one return. There must be at least one component invocation. Calls accept exactly one identifier argument. Assignments in `flow` require `let`; in `def`, `let` is optional. `await` is optional syntax before a call and does not change sequential execution. Semicolons are optional after imports, assignments and return.

Since 0.2, an optional output contract follows the parameter list: `def prepare(order: Order) -> NumberValue:` or `flow prepare(order: Order) -> NumberValue { ... }`. Omitting it preserves prior inference. The declared registered contract must exactly match the inferred return contract; it performs no conversion. See [NSP 002](docs/language/04_OUTPUT_CONTRACT_DESIGN.md) for semantics, examples and compatibility.

Contextual disambiguation is part of this version: after `=`, a bare `await` token is always consumed as the marker; an alias itself named await therefore needs `await await.method(value)` at that position. In def, an identifier immediately followed by `=` starts a bare assignment (including a variable named let); otherwise let is the declaration marker. Prefer descriptive non-keyword names. These are existing parsing behaviors, not a new globally reserved-word policy.

`def` header must start in column one, occupy its own line and end with colon, optional trailing `#` comment/whitespace. Nonempty body lines start with exactly four spaces; eight spaces are accepted only on lines whose content starts `|>`. Empty and `#`-comment-only lines do not require body indentation. Tabs and other indentation widths are rejected. `//` body comments must obey body indentation. No nested blocks or implicit multiple functions exist. Tokens may span physical lines only where both the layout policy and grammar allow them; this is not full Python layout syntax.

The unindented `def` example from the request is invalid. Four-space indentation is required and retained as a compatibility rule.

## Imports and components

Supported import identifiers: typescript/javascript/python/c/cpp/csharp/wasm. WASM is a restricted target, not another source language. Imports select a language and component reference from the bundled registry; they do not install packages, resolve paths or execute code. Exact pins such as `scale@1.0.0` are supported. Legacy unpinned references remain mapped to 1.0.0; ranges/latest are unsupported. Maximum 16 imports. Duplicate aliases are semantic errors; unused imports are warnings.

## Expressions and pipeline semantics

Only component calls in assignments and identifier-based return pipelines are supported. No literals, arithmetic, nested calls, indexing, multiple arguments, branching, loops, exceptions, user-defined callable functions or default arguments exist.

`return input |> a.first |> b.second` means invoke `a.first(input)`, wait and validate its output, then invoke `b.second(previousOutput)`, wait and validate, then return that output. The pipe target has no parentheses and receives exactly one complete value, not spread arguments. There is no general operator precedence because no other expression operators are supported. Pipelines occur only after return in this version; nesting is rejected.

At most 24 total invocations, counting assignment calls and pipe stages. Intermediate pipe bindings are compiler-generated and avoid the parameter and declared variable names. They are visible only in the lowered invocation representation; the AST retains the explicit pipe structure. Failure stops downstream execution; no implicit retry or parallelism occurs.

## Types and contracts

Parameter types and component inputs/outputs are registered nominal contract names. User-defined type declarations and structural coercions are absent. Static checking validates names, method identity, definition-before-use and nominal compatibility. Runtime data validation uses the existing contract engine before/after each call.

An optional declared output is also a registered nominal contract. An unknown name produces UNKNOWN_TYPE; a mismatch produces RETURN_TYPE_MISMATCH at the declaration's source span and prevents execution. The analysis outputType remains the inferred actual type. The declaration neither creates a schema nor overrides component validation.

Contract fields currently support string/number/boolean, objects and bounded arrays. Numbers must be finite within +/-1e9; strings have a 500-code-unit bound; arrays have a maximum of 100 elements or the smaller declared bound; recursive validation has depth/node/error limits. Required, extra and inherited fields are checked. Null, integer-specific, union, optional, generic, date, binary and refinement contract types are not implemented. JSON being able to represent null does not mean contracts accept it. No automatic lossy conversion is performed.

## Compiler and execution boundaries

Original source → lexer tokens with spans → syntax AST → lowering → existing Program/Step invocation IR → semantic/type analysis → trusted runtime. The prior indentation helper is reused for validation only; rewritten text is not parsed for AST locations. Parser does not consult or invoke runtime workers. AST syntax validity does not imply semantic or execution validity.

IR stays small and language-independent: imports, typed input, ordered component calls, argument/result bindings and return. A new graph scheduler or LLVM IR would add unjustified complexity here. The existing runner executes the validated plan with existing cancellation and resource guards. Process limits are not a general OS sandbox; the restricted WASM worker has its own narrower boundary.

## AST and diagnostics

Every AST node has kind, children, ID and original-source span (start/end offsets and line/column endpoints). Node kinds: Program, Import, Flow, Parameter, Assignment, Call, Return, PipeStage. IDs are deterministic for a source snapshot (`kind:start:end`), not stable across edits. AST is JSON-serializable and contains no executable objects or semantic/type state. Invalid syntax returns no partial AST. Integrity checking validates range/parent/child ordering and bounds; there is no API for executing a user-supplied serialized AST.

Existing diagnostic codes remain stable: SYNTAX, SOURCE_LIMIT, UNKNOWN_COMPONENT, DUPLICATE_ALIAS, UNKNOWN_TYPE, INPUT_CONTRACT, DUPLICATE_VARIABLE, UNKNOWN_ALIAS, UNKNOWN_METHOD, UNKNOWN_VARIABLE, TYPE_MISMATCH, UNKNOWN_RETURN and UNUSED_IMPORT. Categories/spans are additive. Source syntax, semantic/type/component checks and runtime failure remain distinct. No invented numeric confidence or automatically applied fix is returned. Warnings need not block execution; errors do.

Version 0.2 adds RETURN_TYPE_MISMATCH. Flow AST nodes optionally carry outputType/outputTypeSpan; IR optionally carries declaredOutputType. Unannotated source retains its prior IR shape. The compatibility CLI checks a file's AST features against an explicit 0.1 or 0.2 profile, reports its minimum source version and rejects a 0.2 output annotation under 0.1. It does not resolve components, validate input or execute code. Source still has no version directive. See [version policy and corpus](docs/language/05_VERSION_POLICY.md).

## Tooling, versioning and migration

Editor tooling additionally offers bounded error recovery with `EDITOR_EXPECTED_TOKEN` and `EDITOR_RECOVERY_LIMIT` diagnostics and expected-token metadata. The separate `nasaq-editor/1` region document is never executable. Strict parser/CLI/runner behavior remains unchanged. Lexical failures still stop recovery; see [editor recovery limits](docs/knowledge/editor-recovery.md).

`npm run nasaq -- ast examples/python-style.nasq` performs syntax-only inspection and never executes components. `check` performs semantic/contract checks; `run --input` remains explicit execution. Existing flow/def examples and their lowered programs are preserved by a pre-change golden corpus.

Quoted keyword strings previously could compare equal to keywords by value; their rejection is a parser bug correction, not new syntax or a change to the documented valid programs. No valid syntax is deprecated in this slice. Future syntax changes require an NSP with semantics, positive/negative examples, compatibility corpus and migration policy before acceptance.

Local CLI tooling now provides structural formatting preserving comments and invocation semantics with semantic preservation checks, format checking, UNUSED_VARIABLE lint, single-flow variable symbols/definition/references/validated rename, registered alias member completion, variable/component hover, and source feature compatibility checks. These tools do not execute components or overwrite files. See [tooling scope and commands](docs/language/03_TOOLING_TEN_STAGES.md).

Bounded incomplete-document member completion is now available in the workbench for imported aliases after assignments and return pipes. It uses a complete import prefix and the actual registry, not a recoverable executable AST. See [completion scope](docs/knowledge/contextual-completion.md).

Local stdio LSP and bounded editor syntax recovery are implemented separately from execution parsing; see [document service and editor coverage](docs/knowledge/documents-and-lsp.md). Selection formatting, format-on-save, exhaustive recovery, linter configuration and visual AST playground remain unimplemented. AST alone is not lossless; the formatter uses a lossless lexeme inventory. Type and standard-library additions require demonstrated tasks, not feature parity with another language.
