import { runTests } from "@vscode/test-electron";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
const fixture = await mkdtemp(path.join(tmpdir(), "nasaq-editor-host-"));
const profile = path.join(fixture, "profile");
await mkdir(path.join(profile, "User"), { recursive: true });
await writeFile(path.join(profile, "User/settings.json"), JSON.stringify({ "telemetry.telemetryLevel": "off", "update.mode": "none", "extensions.autoUpdate": false, "extensions.autoCheckUpdates": false, "git.enabled": false }));
await runTests({ version: "1.146.0", reuseMachineInstall: false,
  extensionDevelopmentPath: path.resolve("extensions/vscode"), extensionTestsPath: path.resolve("extensions/vscode/test/acceptance.cjs"),
  extensionTestsEnv: { NASAQ_EDITOR_FIXTURE: fixture, NASAQ_EDITOR_REPORT: path.resolve("ci-results/editor-host.json"), ELECTRON_RUN_AS_NODE: undefined },
  launchArgs: [fixture, "--user-data-dir", profile, "--extensions-dir", path.join(fixture, "installed"), "--disable-workspace-trust", "--skip-welcome", "--skip-release-notes", "--disable-updates"],
});
