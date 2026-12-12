import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { executeWasm } from "./wasm.ts";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRuntimeProbe } from "./runtime-probe.ts";
import { jsonProcess } from "./process.ts";
import { executeBuiltin } from "./builtins.ts";
import { findComponent } from "../core/registry.ts";
import type { Component, Data, RuntimeState } from "../core/types.ts";

export const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const extension = process.platform === "win32" ? ".exe" : "";
const localPython = path.join(
  root,
  ".venv",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
export const python = existsSync(localPython)
  ? localPython
  : process.platform === "win32"
    ? "python"
    : "python3";

const probePython = createRuntimeProbe(python, ["--version"]);
const probeDotnet = createRuntimeProbe("dotnet", ["--list-runtimes"]);

export async function runtimeStates(): Promise<RuntimeState[]> {
  const [pythonReady, dotnetReady] = await Promise.all([
    probePython(),
    probeDotnet(),
  ]);
  return [
    {
      language: "wasm",
      available: existsSync(path.join(root, "native-build/double.wasm")),
      detail: "Import-free WASM · 1 MiB memory · 1 second deadline",
    },
    {
      language: "csharp",
      available:
        dotnetReady &&
        existsSync(path.join(root, "native-build/csharp/NasaqBridge.dll")),
      detail:
        ".NET 9 · شغّل npm run dotnet:build؛ توافق بيئة التشغيل يُختبر عند التنفيذ",
    },
    {
      language: "typescript",
      available: true,
      detail: `Node ${process.versions.node} · tsx`,
    },
    {
      language: "javascript",
      available: true,
      detail: `Node ${process.versions.node} · JSON process`,
    },
    {
      language: "python",
      available: pythonReady,
      detail: pythonReady
        ? "Python · isolated mode · JSON process"
        : "ثبّت Python أو جهّز .venv",
    },
    {
      language: "c",
      available: existsSync(path.join(root, `native-build/scale${extension}`)),
      detail: "Native binary · شغّل npm run native:build عند غيابه",
    },
    {
      language: "cpp",
      available: existsSync(path.join(root, `native-build/clamp${extension}`)),
      detail: "Native binary · شغّل npm run native:build عند غيابه",
    },
  ];
}

export async function executeComponent(
  component: Component,
  input: Data,
  signal?: AbortSignal,
): Promise<unknown> {
  if (signal?.aborted) throw new Error("أُلغي التشغيل.");
  const trusted = findComponent(
    component.language,
    `${component.id}@${component.version}`,
  );
  if (
    !trusted ||
    [
      "source",
      "method",
      "input",
      "output",
      "transport",
      "protocol",
      "inputVersion",
      "outputVersion",
    ].some(
      (key) =>
        component[key as keyof Component] !== trusted[key as keyof Component],
    )
  )
    throw new Error("المكوّن لا يطابق السجل الموثوق.");
  component = trusted;
  if (component.transport === "wasm-worker")
    return executeWasm(
      await readFile(path.join(root, "native-build/double.wasm")),
      component.method,
      input.value as number,
      { signal },
    );
  if (component.language === "typescript")
    return executeBuiltin(component.id, input);
  if (component.language === "javascript")
    return jsonProcess(
      process.execPath,
      [path.join(root, component.source), component.id],
      input,
      { cwd: root, signal },
    );
  if (component.language === "python")
    return jsonProcess(
      python,
      ["-I", "-u", path.join(root, component.source), component.id],
      input,
      { cwd: root, signal },
    );
  if (component.language === "csharp") {
    const worker = path.join(root, "native-build/csharp/NasaqBridge.dll");
    if (!existsSync(worker))
      throw new Error("مكوّن C# غير مبني. شغّل npm run dotnet:build.");
    return jsonProcess("dotnet", [worker], input, { cwd: root, signal });
  }
  const executable = path.join(
    root,
    "native-build",
    `${component.id}${extension}`,
  );
  if (!existsSync(executable))
    throw new Error(
      "المكوّن الأصلي غير مبني. شغّل npm run native:build ثم أعد المحاولة.",
    );
  // Project-controlled registry determines the filename. User source never determines a path.
  return jsonProcess(executable, [], input, { cwd: root, signal });
}
