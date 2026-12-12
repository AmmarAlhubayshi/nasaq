import type { ReactNode } from "react";
import type { Language } from "../../core/types.ts";
import { shortNames } from "./model.ts";

export function LanguageMark({ language }: { language: Language }) {
  return (
    <span className={`language-mark lang-${language}`} dir="ltr">
      {shortNames[language]}
    </span>
  );
}
export function Status({
  state,
  children,
}: {
  state: "ok" | "warning" | "error" | "neutral";
  children: ReactNode;
}) {
  return (
    <span className={`status status-${state}`}>
      <i />
      {children}
    </span>
  );
}
