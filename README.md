# نسق · NASAQ

نسق تجربة برمجية محلية تجعل ربط المكونات المكتوبة بلغات مختلفة واضحًا وقابلًا للفحص: تكتب مسارًا مبسطًا، تفحص عقود المدخلات والمخرجات، ثم تشاهد نتيجة كل خطوة ودليل تنفيذها داخل واجهة عربية. التنفيذ الحالي يدعم مكونات مسجلة من TypeScript وJavaScript وPython وC وC++ وC#، بالإضافة إلى عامل WASM عددي محدود. الهدف تقليل كلفة الربط والصيانة؛ لا يدعم المشروع كل لغة أو مكتبة تلقائيًا.

Latest recorded local verification: **2026-12-12** — 120 unit/integration tests, 41 Chromium tests, 33 fixed intent cases and 11 registered adapter checks passed. [Evidence and limitations](docs/knowledge/quality/language-verification-2026-12-12.md). These are local results, not a hosted CI badge or a claim of general AI understanding.

## صور الواجهة · Interface screenshots

Actual local application captures using bundled example data (2026-12-13). The workbench image shows a real six-language execution and its checked result.

![مساحة نسق العربية: الشيفرة وخريطة اللغات الست ونتيجة التنفيذ](docs/media/nasaq-workbench.png)

<details>
<summary>مصنع التطبيقات والواجهة على الهاتف · Factory and mobile</summary>

![معاينة ملفات قالب المهام في مصنع التطبيقات، قبل تشغيل التطبيق المولد](docs/media/nasaq-app-factory.png)

<img src="docs/media/nasaq-mobile.png" width="300" alt="واجهة نسق العربية ومحرر الشيفرة على شاشة هاتف بعرض 430 بكسل" />

</details>

Product direction: keep local services understandable and maintainable when technical expertise changes. See [service continuity and knowledge handoff](docs/knowledge/continuity-mission.md) for the hypothesis, acceptance targets and remaining gaps. Start with the working [community continuity example](examples/projects/community-continuity/README.md).

`npm run editor:build` builds the local VS Code development extension; `npm run editor:test` exercises it in a pinned isolated editor (downloads its test archive on first run). [Setup and coverage](extensions/vscode/README.md). `npm run nasaq -- project-check examples/projects/community-continuity` verifies a local project lock without executing it or installing packages.

## Environment setup and diagnostics

`npm run ci:verify` is the strict CI profile: all seven runtime targets must exist; adapter protocol checks run first, then typecheck, unit tests, fixed intent evaluation and production Chromium tests. Skips, flaky browser results and missing summaries fail the gate. Build adapters and install Playwright Chromium first. The Windows workflow is prepared locally; no hosted run is claimed. Only metadata is retained in `ci-results/summary.json`. See [CI scope and setup](docs/knowledge/ci-quality-gate.md).

Use Node 24.20+ from the project directory. Review the source and lockfile, run `npm ci`, then `npm run doctor` and `npm run check`. Doctor checks local tool versions and file presence; it does not install tools, run application components, call a model or certify a clean build. `npm run doctor -- --ai` adds an optional Ollama CLI version check only. Missing Python/compiler/.NET/Graphify tooling is reported separately from the core editor requirements.

For the complete adapter test suite, prepare the required native, WASM and .NET builds explicitly. Project development tools are pinned in `requirements-tools.txt`; install them manually into a Python environment only when needed. `npm run graph` now finds a working Python 3 with Graphify instead of assuming `.venv/Scripts/python.exe` exists. See [environment guide and verification](docs/knowledge/environment-setup.md) for limits and the clean-copy check.

Development resources: [roadmap and 10 GitHub precedents](docs/knowledge/development-plan.md), [full Arabic development prompt](docs/knowledge/prompts/nasaq-master-prompt.md), [current test report](docs/knowledge/quality/retest-2026-11-14.md).

A working local-first prototype of a polyglot orchestration language, with an Arabic workbench. **v0.1: bounded language and trusted bundled components, not a general-purpose language or an autonomous AI coding platform.**

## Phase-two preview: generate a complete local task project

The CLI now validates JSON or `.nasq` app specifications and generates one explicit `local-crud@1` blueprint: a local Task app with title/completion fields, Arabic or English UI, Node built-in SQLite, CRUD, tests, configuration, source hashes and a knowledge vault. No extra application dependencies, model calls or automatic execution.

```powershell
npm run nasaq -- check-app examples/apps/tasks.nasq
npm run nasaq -- plan-app examples/apps/tasks.json
# Create the parent directory if absent; output itself MUST be new.
npm run nasaq -- build-app examples/apps/tasks.nasq --out generated/my-tasks
```

Generation refuses an existing output directory, invalid specification and existing symlink/junction parents. It never upgrades, overwrites or executes a project. To run after reviewing the generated source, manually enter its directory and use `npm test`, then `npm start` (Node 24.20+). The Arabic **مصنع التطبيقات** tab now previews JSON/`.nasq` app specifications and the exact file manifest, then exports a canonical specification for CLI generation. Editing invalidates the preview, including delayed responses. There is no generated-code sandbox or free-form AI generation. See [factory UI](docs/knowledge/app-factory-ui.md) and [implementation limits](docs/knowledge/phase-2-implementation.md).

## What works

The implemented source grammar is specified in [NASAQ_LANGUAGE_SPEC.md](NASAQ_LANGUAGE_SPEC.md). The frontend separates original-source lexing, syntax AST, lowering to the existing invocation IR, and semantic/type checks. `npm run nasaq -- ast examples/python-style.nasq` exports a syntax-only tree without execution. Local tooling includes structural formatting preserving comments and invocation semantics, variable navigation/rename and bounded member completion; a local stdio LSP exposes these tools to external editors. `npm run nasaq -- compatibility examples/output-contract.nasq nasaq-language/0.2` checks actual source features against the target profile without semantic validation or execution. [Version policy and limits](docs/language/05_VERSION_POLICY.md).

The app factory now includes a bounded **intent review draft**: original request, template assumptions, limitations, actual resolved flow components and acceptance checks marked not-run. Requirement coverage and conflicts remain explicitly not-evaluated; the prototype preserves one verbatim request, not a complete semantic requirements extraction. It adds no execution or file-write authority. [Engineering audit and result](docs/evolution/07_IMPLEMENTATION_AND_VERIFICATION.md) · [Master engineering roadmap](docs/evolution/06_MASTER_ENGINEERING_ROADMAP.md).

Current development includes six source languages (C#/.NET 9 added), nested object/array contracts, Python-inspired `def` syntax, and an import-free numeric WASM execution target. The app factory has an **explicit opt-in local AI** button for the installed Ollama `qwen3.5:4b` model. It interprets supported requests into reviewed proposals only; it does not generate arbitrary executable programs. [Current project prompt and limits](docs/knowledge/prompts/project-state-prompt.md).

Build C# with `npm run dotnet:build` and the bounded C/WASM worker with `npm run wasm:build` before the complete quality gate. `npm run conformance` checks the registered adapters; `npm run evaluate:ai` performs a separate local-model smoke evaluation. WASM restrictions apply only to that numeric worker; the other subprocesses are not OS sandboxes.

**Simple intent first:** in **مصنع التطبيقات**, write `أنشئ تطبيق مهام باسم "مشروعي"`, review the proposal, then accept it for specification review. Advanced JSON/`.nasq` editing is optional. The current interpreter is a bounded local command vocabulary, not a connected AI model; it rejects added unsupported requirements rather than dropping them. [Principle, stages and quality gates](docs/knowledge/simple-language-quality.md).

Run `npm run quality` for TypeScript, unit/integration tests, the fixed intent evaluation and production browser tests. `npm run evaluate` runs only the intent regression corpus; its score is not general-language accuracy.

Adapter imports support exact bundled pins, e.g. `use c "scale@1.0.0" as scale`. The registry displays adapter and contract revisions; execution evidence includes resolved component versions. Legacy imports remain fixed to bundled 1.0.0. Unavailable versions fail before execution. See [versioned adapters and limits](docs/knowledge/versioned-adapters.md).

- Editable `.nasq` source: imports, one typed flow parameter, named call steps, explicit return, and compact `return input |> alias.method` pipelines. See [language guide](docs/knowledge/language-pipelines.md).
- Static symbol and nominal contract checks; strict runtime field/type checks before and after each call.
- Real TypeScript → JavaScript → compiled C → compiled C++ → Python execution over a shared numeric contract.
- A separate order example passes Arabic JSON through TypeScript → Python → JavaScript.
- Flow visualization, per-step inputs/outputs, error diagnostics, evidence export and stale-result detection.
- Eight explicit agent roles with **local deterministic reports**. No LLM provider or autonomous AI reasoning is configured.
- Browser draft persistence, reversible example loading, `.nasq` export and a responsive Arabic UI.
- Optional browser speech input after consent. Provider processing depends on the browser; unsupported browsers retain text input.
- Local prompt-to-template proposals for two examples, with review before applying. Free-form code generation is not implemented.

## Run on Windows

Prerequisites: Node 24.20+, Python 3.10+, and npm. `uv` is convenient for project tools. The complete adapter profile additionally needs the .NET SDK pinned in `global.json` and the compiler tools pinned in `requirements-tools.txt`. No API key is needed for the bundled examples.

```powershell
cd nasaq
npm ci
uv venv .venv
uv --system-certs pip install --python .venv/Scripts/python.exe -r requirements-tools.txt
npm run native:build
npm run dev
```

Open **http://127.0.0.1:4317**. The development server listens on loopback only. `Ctrl+C` stops it.

If GCC/Clang is already available, the native build uses it; otherwise it uses the discovered Python environment with Zig. Unbuilt native adapters are shown as unavailable, while the three-language example still works. C/C++ binaries are platform-specific and must be rebuilt on a different machine. The `graph` npm command discovers a Python environment with Graphify and performs code-only local extraction.

For a production build served locally:

```powershell
npm run build
npm start
```

## Language example

```nasq
use typescript "numbers" as numbers
use javascript "adjust" as adjust
use c "scale" as scale
use cpp "clamp" as clamp
use python "inspect" as inspect

flow polyglot(order: Order) {
  let initial = numbers.prepare(order)
  let adjusted = await adjust.apply(initial)
  let doubled = await scale.double(adjusted)
  let bounded = await clamp.limit(doubled)
  let result = await inspect.describe(bounded)
  return result
}
```

Input: `{"customer":"عمر","amount":120}`.
Expected output: `{"value":260,"squared":67600,"positive":true}`.

Contracts and methods are in `src/core/registry.ts`. Registered contracts include primitive fields and bounded nested object/array validation. Contract names are nominal: similarly shaped names are not silently considered interchangeable. No arbitrary library imports, loops, user-defined type declarations, automatic language translation or shared native memory are supported yet.

## Verification

The language also works without the browser:

```powershell
npm run nasaq -- check examples/polyglot.nasq --input examples/order.json
npm run nasaq -- run examples/polyglot.nasq --input examples/order.json
```

The CLI emits JSON analysis/evidence, exits with 1 on failed validation/execution, and exits with 2 for incorrect command syntax.

```powershell
npm test
npm run build
npm run test:browser
npx tsx scripts/smoke.ts
```

If Playwright Chromium is not installed, run `npx playwright install chromium`. Native tests explicitly skip if native adapters are absent; build them to exercise all five languages.

The tests cover language rejection cases, invalid data, real workers, Arabic round-tripping, native boundaries, process deadlines/output limits, stale evidence, browser persistence, mobile navigation, template review and HTTP request restrictions. Tests are evidence for these cases, not a proof of general correctness.

An initial invocation of newly built native workers was slow and hit a deadline during development. Isolated direct invocations and subsequent runtime/browser suites passed. The cause of that initial delay was not established; cold-start behavior on other Windows machines is not yet characterized.

## Security boundary

Only trusted bundled components can execute. User source never becomes a shell command, executable path, dynamic import or compiled code. JSON worker processes receive a reduced environment; no provider keys are forwarded. Per-worker deadline: 3 seconds; flow deadline: 15 seconds; output: 64KB; active runs: 2; body: 64KB.

**This is not an OS sandbox.** Workers are local processes with the user's operating-system identity. Do not add untrusted adapters or expose the server publicly. HTTP Host/Origin/custom-header checks reduce browser-origin attacks; they do not authenticate another local program. A production multi-user service needs authentication, OS/container isolation, stronger resource controls and an independent security review.

Monetary and risk examples are synthetic demonstrations and are not suitable for financial decisions. Real money requires explicit decimal/minor-unit semantics and domain validation.

## Knowledge and project structure

```text
src/core/          Language, contracts and static analysis
src/server/        Local HTTP API, execution, resource guards and role reports
src/web/           Arabic React workbench
components/       Trusted JS, Python, C and C++ workers
scripts/          Native build, smoke check and code-only graph
tests/            Runtime, language, browser and HTTP checks
docs/knowledge/   Portable Obsidian-compatible project vault
```

Graphify is installed at project scope in `.venv/`. Run `npm run graph` after meaningful structural changes. Only allowlisted source folders and code extensions are indexed structurally; no semantic extraction or external model APIs. `graphify-out/` and `.venv/` are ignored by Git.

## Next implementation milestones

1. Versioned third-party adapter interface with isolation before untrusted execution.
2. Contract evolution, source maps and generated bridge bindings.
3. Explicitly configured model providers with reviewed data policy, task budgets and independently reviewed edits.
4. Real multi-agent task execution and acceptance benchmarks; no claim of superiority over Claude is made.
# Language 0.2: optional output contracts

Nasaq accepts `def prepare(order: Order) -> NumberValue:` and the equivalent `flow` signature. The annotation is optional; a declared contract is checked against the inferred output before execution. Existing 0.1 source remains accepted. See [design and verification](docs/language/04_OUTPUT_CONTRACT_DESIGN.md) and run `npm run nasaq -- check examples/output-contract.nasq` for the sample.
