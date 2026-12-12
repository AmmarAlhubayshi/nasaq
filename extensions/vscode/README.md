# Nasaq Local — development extension

From the Nasaq root, run `npm ci` then `npm run editor:build`. The build bundles the official MIT language client and server with notices derived from the actual bundled packages, including nested versions. Generated `dist/` is ignored; it is not a published VSIX.

With VS Code installed, launch an isolated development window:

```powershell
code --extensionDevelopmentPath="C:/absolute/path/to/nasaq/extensions/vscode" "C:/absolute/path/to/nasaq/examples/projects/community-continuity"
```

Open `main.nasq`. The extension starts its bundled server over stdio; it does not send code to a model or open a network port. Standard completion, hover, definition, references, rename and formatting call the shared language service. Rename requires client support for versioned `documentChanges`. Full-document sync is advertised, not incremental sync. At most 16 documents are open in the service. No debugger, syntax coloring grammar, marketplace installation or auto-update is provided.

`npm run editor:test` downloads pinned VS Code 1.146.0 when absent and launches an isolated Extension Development Host using Microsoft's official test harness. It uses generated temporary data and a separate profile with telemetry and automatic updates disabled. The archive stays in ignored `.vscode-test/`; your installed editor profile is not modified. Node uses system CA trust without disabling certificate validation.

Acceptance passed on Windows, 2026-11-17: output-contract diagnostic, variable definition, rename, actual completion edit, formatting and document close. Safe metadata is written to ignored `ci-results/editor-host.json`. This is an automated real-editor session, not a human usability study. The initial run exposed rejection of the official client's `--clientProcessId` argument; it was corrected and the entire session passed. No extension was published or installed into a personal editor.
