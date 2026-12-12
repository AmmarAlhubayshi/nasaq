# Your Nasaq local task application

This project is generated from the trusted `local-crud@1` template. It implements task creation, listing, title editing, completion, deletion and local SQLite persistence. No AI calls, accounts, authentication, cloud sync or external packages are configured.

## Run manually

Requires **Node.js 24.20 or newer in the 24.x series**. No npm installation is needed because the application uses Node built-ins.

```text
npm test
npm start
```

Open `http://127.0.0.1:4320/tasks`. Stop with Ctrl+C. On Windows PowerShell, use `$env:PORT='4321'` before `npm start` if that port is occupied.

The application writes `data/tasks.sqlite` with SQLite WAL sidecars. Keep that directory to preserve tasks. Do not delete or replace it when changing source files; back it up before manual changes. The generator will refuse to overwrite an existing project directory.

## Files

- `app.config.json`: display title and locale; no executable expressions.
- `app.mjs`: local HTTP API and fixed asset routes.
- `store.mjs`: validation and parameterized SQLite operations.
- `public/`: dependency-free accessible task UI.
- `app.test.mjs`: real store persistence, data rejection and HTTP tests.
- `nasaq.spec.json`: canonical specification that produced this app.
- `nasaq.manifest.json`: file hashes and criteria; generation does **not** mark criteria verified.
- `docs/knowledge/`: minimal portable knowledge vault.

## Optional project knowledge graph

The Markdown vault is in `docs/knowledge/`. For project-local code-only Graphify tooling on Windows:

```text
uv venv .venv
uv --system-certs pip install --python .venv/Scripts/python.exe -r requirements-tools.txt
.venv/Scripts/python.exe scripts/graph.py
```

On Unix use `.venv/bin/python` instead. This indexes code structurally only, excludes the SQLite data and documents, disables skill auto-refresh, uses zero model tokens, and ignores generated graph files in Git. It is a development tool and is not needed to run the task application. Refresh after structural changes.

## Runtime limits

Local single-user app, at most 1000 tasks, title length 1–200 visible characters. Only the Task model with `title` and `done` is supported by this template. Do not expose the server publicly: it has local browser guards, not user authentication. It is not an OS sandbox. Generated-source execution is never initiated by Nasaq's build command; running the commands above is a separate manual choice.

The generator copies reviewed first-party template source and serializes configuration as JSON; it does not run user prompts as code. Treat subsequent manual or AI modifications as untrusted and review them before running. Automated tests do not establish screen-reader compatibility or a general security guarantee.
