import { LANGUAGE_VERSION } from "./ast.ts";
export const SUPPORTED_SOURCE_VERSIONS = Object.freeze(["nasaq-language/0.1", "nasaq-language/0.2"] as const);
/** Compiler capability metadata, not a check of any supplied source file. */
export function versionSupport(version: string) {
  return { requested: version, supported: LANGUAGE_VERSION, supportedVersions: [...SUPPORTED_SOURCE_VERSIONS], compatible: (SUPPORTED_SOURCE_VERSIONS as readonly string[]).includes(version), scope: "compiler-version-support" as const, migration: "not-performed" as const };
}
