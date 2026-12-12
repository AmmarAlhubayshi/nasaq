import { readFile, stat } from "node:fs/promises";
import { analyze } from "./core/analyze.ts";
import { run } from "./server/runner.ts";
import { parseApp } from "./build/parse-app.ts";
import { validateAppSpec } from "./build/validate-spec.ts";
import { planApp, generateApp } from "./build/generate.ts";
import { parse } from "./core/parser.ts";
import { LANGUAGE_VERSION } from "./core/ast.ts";
import { sourceCompatibility } from "./core/language-policy.ts";
import { resolveProject, writeProjectLock } from "./project/resolve.ts";
import { formatSource, lintSource, variableSymbols, symbolAt, renameVariable, completeMembers, hoverAt } from "./core/tooling.ts";

async function readBounded(filename: string): Promise<string> {
  const info = await stat(filename);
  if (!info.isFile() || info.size > 65_536) {
    throw new Error("Expected a text file no larger than 64KB.");
  }
  return readFile(filename, "utf8");
}

async function main() {
  const [command, filename, ...options] = process.argv.slice(2);
  if (command === "project-check" || command === "project-lock") {
    if (!filename || options.length) throw new Error("Usage: project-check|project-lock <project-directory>");
    console.log(JSON.stringify(await (command === "project-check" ? resolveProject(filename) : writeProjectLock(filename)), null, 2));
    return;
  }
  if (["format", "lint", "symbols", "definition", "references", "rename", "complete", "hover", "compatibility"].includes(command)) {
    if (!filename) throw new Error("A source filename is required");
    const source = await readBounded(filename);
    if (command === "format") {
      if (options.length && !(options.length === 1 && options[0] === "--check")) throw new Error("Usage: format <file> [--check]");
      const text = formatSource(source);
      if (options.length) {
        console.log(JSON.stringify({ formatted: text === source, execution: "not-performed" }));
        if (text !== source) process.exitCode = 1;
      } else process.stdout.write(text);
      return;
    }
    const expected = command === "rename" ? 2 : ["definition", "references", "hover", "complete", "compatibility"].includes(command) ? 1 : 0;
    if (options.length !== expected) throw new Error("Usage: <action> <file> [offset|alias|version] [new-name]");
    const offset = Number(options[0]);
    if (["definition", "references", "hover", "rename"].includes(command) && (!Number.isInteger(offset) || offset < 0 || offset >= source.length)) throw new Error("Offset must be an in-range UTF-16 integer");
    const lint = command === "lint" ? lintSource(source) : [];
    const sourceCheck = command === "compatibility" ? sourceCompatibility(source, options[0]) : null;
    const result = command === "lint" ? lint
      : command === "symbols" ? variableSymbols(source)
      : command === "definition" ? symbolAt(source, offset)?.definition ?? null
      : command === "references" ? symbolAt(source, offset)?.references ?? []
      : command === "rename" ? renameVariable(source, offset, options[1])
      : command === "complete" ? completeMembers(source, options[0])
      : command === "hover" ? hoverAt(source, offset)
      : sourceCheck;
    console.log(JSON.stringify({ result, execution: "not-performed" }, null, 2));
    if (command === "lint" && lint.some(d => d.severity === "error")) process.exitCode = 1;
    if (sourceCheck?.compatible === false) process.exitCode = 1;
    return;
  }
  if (command === "ast") {
    if (!filename || options.length)
      throw new Error("Usage: ast <flow.nasq> (syntax-only; no execution)");
    const parsed = parse(await readBounded(filename));
    console.log(
      JSON.stringify(
        {
          languageVersion: LANGUAGE_VERSION,
          syntaxValid: !!parsed.ast,
          execution: "not-performed",
          ast: parsed.ast,
          diagnostics: parsed.diagnostics,
        },
        null,
        2,
      ),
    );
    if (!parsed.ast) process.exitCode = 1;
    return;
  }
  if (["check-app", "plan-app", "build-app"].includes(command)) {
    if (
      !filename ||
      (command === "build-app"
        ? options.length !== 2 || options[0] !== "--out"
        : options.length !== 0)
    ) {
      console.error(
        "Usage: npm run nasaq -- <check-app|plan-app> <spec.json|app.nasq> OR build-app <spec> --out <new-directory>",
      );
      process.exitCode = 2;
      return;
    }
    const text = await readBounded(filename);
    const result = filename.endsWith(".json")
      ? validateAppSpec(JSON.parse(text))
      : parseApp(text);
    if (!result.spec) {
      console.error(
        JSON.stringify({ valid: false, errors: result.errors }, null, 2),
      );
      process.exitCode = 1;
      return;
    }
    if (command === "check-app") {
      console.log(
        JSON.stringify(
          { valid: true, spec: result.spec, execution: "not-performed" },
          null,
          2,
        ),
      );
      return;
    }
    if (command === "plan-app") {
      const plan = await planApp(result.spec);
      console.log(JSON.stringify(plan.manifest, null, 2));
      return;
    }
    console.log(
      JSON.stringify(await generateApp(result.spec, options[1]), null, 2),
    );
    return;
  }
  const validOptions =
    options.length === 0 || (options.length === 2 && options[0] === "--input");
  if (!filename || !["check", "run"].includes(command) || !validOptions) {
    console.error(
      "Usage: check|run <flow.nasq> [--input input.json]; check-app|plan-app <app.nasq|spec.json>; build-app <app-spec> --out <new-directory>",
    );
    process.exitCode = 2;
    return;
  }
  const source = await readBounded(filename);
  const input = options[1]
    ? JSON.parse(await readBounded(options[1]))
    : undefined;
  if (command === "check") {
    const analysis = analyze(source, input);
    console.log(JSON.stringify(analysis, null, 2));
    if (!analysis.valid) process.exitCode = 1;
    return;
  }
  if (input === undefined)
    throw new Error("Running requires --input input.json.");
  const result = await run(source, input);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== "passed") process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Command failed.");
  process.exitCode = 1;
});
