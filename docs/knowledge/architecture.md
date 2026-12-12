---
title: المعمارية
tags: [nasaq, architecture]
---
# المعمارية

Phase-two preview adds `src/build/`: canonical app specification, strict validation, a separate app parser, and deterministic file generation from reviewed `templates/local-crud/`. CLI `build-app` writes only a new user-selected directory. Generated configuration is data, never injected source expressions. Existing flow execution remains unchanged. All manifest criteria start `not-run`; generation is not a test result. The local Task template is tested directly as trusted first-party source, including CRUD, persistence and keyboard behavior. There is no automatic generated-code runner or AI provider.

React workbench → loopback Express API → lexer/parser → typed registry validator → sequential runner → trusted adapters.

`src/core/` owns the portable language and validation; `src/server/` owns process execution and HTTP trust boundaries. Component manifests define named object contracts. Runtime validates every input and output; contract compatibility is checked before execution. Eight local role reports consume analysis/runtime evidence; they are not autonomous LLM agents.

The editor has a separate bounded recovery document in `src/editor/recovery.ts`; incomplete source regions enrich editor diagnostics but never become execution AST or invocation IR. See [[editor-recovery]].

`src/editor/documents.ts` owns bounded versioned source snapshots shared by the worker and local stdio LSP. The VS Code extension bundles that LSP without duplicating language semantics. `src/project/resolve.ts` independently validates explicit local source scopes and component/source lock fingerprints without execution. See [[documents-and-lsp]] and [[project-locks]]. Product acceptance now centers on [[continuity-mission]].

User text is never passed to eval, a shell, a compiler, dynamic import, or executable path. Registry components are bundled trusted source. Child-process restrictions are resource guards, not an OS sandbox. Native build is an explicit local command.

Graphify is installed in project `.venv/`. `scripts/knowledge_graph.py` extracts only allowlisted source files structurally, with no model backend or external API. Refresh after structural changes.

[[decisions/0001-local-first]] · [[operations]]

## Intent boundary

POST /api/intent uses the bounded local interpreter in src/core/intent.ts. It returns a supported flow/app, clarification, or explicit unsupported result. App specifications pass the same validator as CLI. The browser stages the proposal before replacing the specification; interpretation never executes code. See [[simple-language-quality]].

## Review draft boundary

POST /api/intent/draft wraps the existing interpreter and spec/static validators in a response-only review envelope. It preserves one verbatim request with UTF-16 offsets, derives registered flow metadata, and explicitly marks semantic coverage, conflicts and permissions not-evaluated. It is not an execution plan or authorization token. See ../evolution/07_IMPLEMENTATION_AND_VERIFICATION.md.

## Language frontend 0.1

Original source is lexed with UTF-16 spans, parsed into nasaq-ast/1 syntax nodes, and lowered by core/lower.ts to the existing Program/Step invocation IR. The independent analyzer still checks names/contracts before the existing runner. The indentation helper validates def layout; rewritten text is not used for AST coordinates. CLI ast is syntax-only. See ../../NASAQ_LANGUAGE_SPEC.md and ../language/02_VERIFICATION_AND_NEXT_STAGES.md.
