import type { examples as defaults } from "../../core/examples.ts";
import type { Component, Language, RuntimeState, Schema } from "../../core/types.ts";
export type View =
  | "workspace"
  | "agents"
  | "components"
  | "security"
  | "guide"
  | "builder";
export interface Meta {
  components: Component[];
  schemas: Record<string, Schema>;
  examples: typeof defaults;
  runtimes: RuntimeState[];
  roles: Array<{ id: string; name: string; description: string }>;
  aiConfigured: boolean;
}
export const languages: Language[] = [
  "typescript",
  "javascript",
  "python",
  "c",
  "cpp",
  "csharp",
  "wasm",
];
export const shortNames: Record<Language, string> = {
  typescript: "TS",
  javascript: "JS",
  python: "Py",
  c: "C",
  cpp: "C++",
  csharp: "C#",
  wasm: "WASM",
};
export const viewTitles: Record<View, string> = {
  builder: "مصنع التطبيقات",
  workspace: "مساحة الربط",
  agents: "فريق العمل",
  components: "المكونات والعقود",
  security: "الأمن والصلاحيات",
  guide: "دليل البداية",
};

export type Busy = "run" | "verify" | "plan" | null;
export type EditorTab = "source" | "input";
export type ResultTab = "output" | "trace" | "diagnostics";
