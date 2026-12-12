import type {
  ProgramAst,
  FlowAst,
  ParameterAst,
  AssignmentAst,
  ReturnAst,
} from "./ast.ts";
import type { Program, Step, Import } from "./types.ts";
import type { SourceSpan } from "./source.ts";
export interface ProgramLocations {
  outputType?: SourceSpan;
  imports: SourceSpan[];
  steps: SourceSpan[];
  parameter: SourceSpan;
  returns: SourceSpan;
}
/** Existing Program/Step is the small language-independent invocation IR. */
export function lowerAst(ast: ProgramAst): {
  program: Program;
  locations: ProgramLocations;
} {
  const imports: Import[] = [],
    importSpans: SourceSpan[] = [];
  for (const node of ast.children)
    if (node.kind === "Import") {
      imports.push({
        language: node.language,
        component: node.component,
        alias: node.alias,
        line: node.span.startLine,
      });
      importSpans.push(node.span);
    }
  const flow = ast.children.find((n) => n.kind === "Flow") as FlowAst;
  const parameter = flow.children.find(
    (n) => n.kind === "Parameter",
  ) as ParameterAst;
  const assignments = flow.children.filter(
    (n) => n.kind === "Assignment",
  ) as AssignmentAst[];
  const returned = flow.children.find((n) => n.kind === "Return") as ReturnAst;
  const steps: Step[] = [],
    stepSpans: SourceSpan[] = [];
  for (const node of assignments) {
    const call = node.children[0];
    steps.push({
      variable: node.variable,
      alias: call.alias,
      method: call.method,
      argument: call.argument,
      line: node.span.startLine,
    });
    stepSpans.push(call.span);
  }
  let returns = returned.argument,
    index = 0;
  const used = new Set([parameter.name, ...steps.map((s) => s.variable)]);
  for (const stage of returned.children) {
    let variable: string;
    do {
      variable = `__nasaq_pipe_${index++}`;
    } while (used.has(variable));
    used.add(variable);
    steps.push({
      variable,
      alias: stage.alias,
      method: stage.method,
      argument: returns,
      line: stage.aliasSpan.startLine,
    });
    stepSpans.push({
      ...stage.span,
      start: stage.aliasSpan.start,
      startLine: stage.aliasSpan.startLine,
      startColumn: stage.aliasSpan.startColumn,
    });
    returns = variable;
  }
  return {
    program: {
      ...(flow.outputType ? { declaredOutputType: flow.outputType } : {}),
      imports,
      flow: flow.name,
      parameter: parameter.name,
      inputType: parameter.type,
      steps,
      returns,
    },
    locations: {
      ...(flow.outputTypeSpan ? { outputType: flow.outputTypeSpan } : {}),
      imports: importSpans,
      steps: stepSpans,
      parameter: parameter.span,
      returns: returned.argumentSpan,
    },
  };
}
