export class ToolingError extends Error {
  constructor(public code: "INVALID_EDITS" | "INVALID_SYNTAX" | "FORMAT_CHANGED_MEANING" | "FORMAT_SOURCE_LIMIT" | "SOURCE_INVALID" | "NO_VARIABLE" | "NAME_CONFLICT" | "RENAME_INVALID", message: string) {
    super(message);
  }
}
