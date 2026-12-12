---
title: التشغيل
tags: [nasaq, operations]
---
# التشغيل

Prerequisites: Node 24.20+, Python 3.10+. C/C++ requires GCC/Clang or the pinned Zig Python package; the full profile also uses the .NET SDK pinned in global.json.

```powershell
npm ci
npm run native:build
npm run dev
```

Open the printed loopback URL. Tests: `npm test`; type/build check: `npm run build`; browser tests: `npm run test:browser` after installing a Playwright Chromium browser if absent.

Graph: `uv venv .venv`, `uv pip install --python .venv/Scripts/python.exe graphifyy`, then `npm run graph`. Code-only local extraction, zero model tokens. Generated files ignored.

Runtime execution accepts only bundled components. Timeout and output limits do not provide full CPU/memory/network isolation. Keep the server bound to loopback and do not expose it publicly. Speech recognition may send audio to the browser provider after explicit consent; no microphone use on startup.

## Quality gate

Run npm run quality for type checking, unit tests, fixed intent evaluation and production Chromium checks. Run npm run evaluate for the fixed intent corpus alone. A passing corpus is not general AI accuracy; the local interpreter is not a connected model.

For read-only language inspection: npm run nasaq -- ast examples/python-style.nasq. A successful AST export proves syntax only; use check for semantic validation. Structural formatting and a local stdio LSP are implemented; see [[documents-and-lsp]] and [formatter scope](../language/06_STRUCTURAL_FORMATTER.md). Neither syntax inspection nor formatting executes components.
