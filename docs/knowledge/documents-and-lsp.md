---
title: Document service and local editor protocol — phases 10 to 12
tags: [nasaq, editor, architecture, verification]
---
# Versioned document service

`src/editor/documents.ts` owns open/change/close for up to 16 local file or untitled URIs and 32 pending requests. It performs no disk reads. Text is bounded to 32,769 UTF-16 units to allow an over-limit language diagnostic. Versions are nonnegative safe integers and changes must increase them. Windows drive URIs are case-insensitive; remote hosts, query strings and fragments are rejected.

Each document caches only its current source snapshot. Diagnostics, contextual completion, definition/references, hover, rename and formatting use that source/version. Change and close abort pending requests; post-work checks discard obsolete results. Apply requires the original version and an increasing next version. Reopening an identical URI/version cannot revive an old request because record identity is checked. Cancellation is cooperative; bounded synchronous parsing is not interrupted mid-call. Tests exercise 499 changes with cancelled work, same-named files in different directories and zero service records after dispose. These counters are not heap profiling.

The browser worker now uses this service internally while keeping its one-active/one-latest client queue. Closing the worker terminates the whole service. Server execution still independently reanalyzes original source.

# Local LSP

`src/lsp/` uses Microsoft's MIT `vscode-languageserver@11.0.0` and `vscode-languageserver-textdocument@1.0.16`. Framing is not custom. Full-document sync, push diagnostics, cancellation, completion, hover, definition, references, versioned rename, formatting and initialize/shutdown/exit are implemented. Rename is advertised only with client support for versioned `documentChanges`. No workspace scanning, model invocation, network listener or execution provider is exposed.

Start directly with `node --import tsx src/lsp/main.ts --stdio`. npm's normal status banners must not enter protocol stdout. The extension runs a bundled stdio server and includes licenses from actual bundled inputs, including nested dependency versions. Unknown transport flags are rejected; the official parent's process ID argument is accepted. Cancellation before dispatch returns RequestCancelled; handlers check version and cancellation before and after work.

The document boundary checks source limits, but the official reader buffers frames first. There is no claimed hard memory bound against a hostile Content-Length header. This is a trusted-client local stdio service, not a hardened public endpoint. Formatting replies use standard text edits, so clients must discard stale replies; rename additionally carries the original version.

# Verification

Protocol tests use real processes, fragmented UTF-8 frames, two-error diagnostics, over-limit source rejection without consuming its version, close diagnostics, unknown methods, queued cancellation and clean shutdown. Features check original ranges, contract/version completion and version-7 rename. Document-service tests reject version-7 edits after version 8.

An isolated VS Code 1.146.0 Extension Development Host passed six operations: output-contract diagnostic, definition, rename, completion acceptance, formatting and close. It is an automated real-editor session, not a human study. The first run exposed an unsupported official parent-process argument; the corrected server passed the full session. The direct transport regression now includes that argument. See [extension setup](../../extensions/vscode/README.md).

MIT client `vscode-languageclient@9.0.1` is pinned because the evaluated 11.0.0 tree reported a moderate minimatch advisory. The selected tree reported zero known advisories on 2026-11-17, not a security certification. Different client/server versions were exercised together for the implemented common LSP features.

[[versioned-editor-analysis]] · [[editor-recovery]] · [[architecture]]
