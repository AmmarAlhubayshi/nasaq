---
title: المتطلبات
tags: [nasaq, requirements]
---
# المتطلبات

- Permanent UX rule: ordinary intent first, minimal grammar, optional advanced source/specification. Clarify ambiguity and disclose unsupported requirements; never silently simplify them away.
- Quality gate: `npm run quality` must pass; fixed intent evaluation requires all cases correct with zero false acceptance. This does not measure general AI understanding.

- Arabic responsive workbench with editable Nasaq source and JSON input.
- Parse imports, one typed input, let/call steps and explicit return.
- Validate symbol references and component input/output contracts before execution.
- Real JSON process bridge to Python, JavaScript and available native C/C++ executables; TypeScript component in host.
- Fixed trusted registry, bounded source/request/output sizes and process deadline; no arbitrary shell execution.
- Show eight roles; disclose local deterministic checks and absent AI provider.
- Persist drafts locally, reset and export, show runtime availability and honest errors.
- Voice opt-in with browser-provider disclosure and complete text fallback.
- No hosted deployment, paid API calls, or semantic indexing.

[[operations]] documents startup and limitations.
