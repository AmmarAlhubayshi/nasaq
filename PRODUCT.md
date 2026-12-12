# Nasaq / نسق

## Platform
web, served locally on loopback. No publication or external code transfer.

## Stack
User approved React and TypeScript with Python interoperability. User additionally requested JavaScript, C, and C++ interoperability. C/C++ require detected native compilers; unavailable adapters must be labeled unavailable.

## Users
Developers composing components across programming languages, with Arabic text and optional voice input.

## Product Purpose

The product direction is **service continuity and maintainable handoff**: help small technical teams keep local services understandable when expertise changes or connectivity is limited. Prioritize evidence-backed understanding, typed integration, reviewed changes and recovery over broad claims of replacing every language. The first reference is `examples/projects/community-continuity/`; it counts manually reviewed readiness tasks through a pinned local Python adapter. It is not a readiness certification. Measurable acceptance targets and remaining gaps are in [the continuity mission](docs/knowledge/continuity-mission.md).
Permanent principle: **the simplest useful language is a statement of intent**. Users should not need boilerplate or memorize grammar for supported tasks. Keep structured code/specifications available for inspection and editing. Ask about ambiguity, disclose unsupported requirements, and separate interpretation from review and execution. A future AI interpreter must satisfy the same validation gates; local pattern matching is labeled local rules.

Write a small Nasaq flow, inspect typed component boundaries, validate contracts, execute trusted bundled components, and inspect real evidence and errors.

## Capabilities and Constraints

Phase-two preview now also implements `check-app`, `plan-app`, and `build-app` CLI commands for one explicit `local-crud@1` Task blueprint. JSON and app-style `.nasq` normalize to a validated specification. A new-directory-only generator emits a dependency-free Node 24.20+/SQLite app with UI, source, tests, manifest and knowledge vault. Generation does not install dependencies or execute output. Model-driven free-form program generation and OS-isolated execution remain unimplemented.
Version 0.1 implements a bounded language, explicit allowlisted component registry, process JSON transport, deterministic role-based checks, local draft persistence, and export. It does not claim universal language support, LLM reasoning, an OS security sandbox, or superiority to commercial models. Eight agent roles are product architecture; local checks are explicitly distinguished from unconfigured AI agents. Browser speech recognition is opt-in and may be processed by the browser provider; text works without it.

## Brand Commitments
Arabic-first usable workbench. Exact language/runtime states, honest failures, editable code and clear evidence. Visual decisions are delegated implementation choices.
