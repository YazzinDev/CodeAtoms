import type { ExampleRepository } from "../../application/ports/ExampleRepository";
import type { CompilationExample } from "../../application/model/CompilationExample";
import { TargetCompiler } from "../../application/model/TargetCompiler";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";
import { deserializeCompilationTrace } from "../serialization/CompilationTraceSerializer";
import catalog from "./catalog.json";

const sourceFiles = import.meta.glob<string>("./sources/**/*.{jack,pas}", {
  eager: true,
  query: "?raw",
  import: "default",
});
const traceLoaders = import.meta.glob<string>("./traces/*.json", {
  query: "?raw",
  import: "default",
});
const tracesByExampleId = new Map<string, Promise<CompilationTrace>>();

const compilationExamples: readonly CompilationExample[] = Object.values(TargetCompiler).flatMap(
  (compiler) =>
    catalog[compiler].map((example) => ({
      id: example.id,
      label: example.label,
      compiler,
      sources: example.sources.map((sourceFileName) => ({
        sourceFileName,
        sourceCode: sourceFiles[`./sources/${compiler}/${sourceFileName}`].replaceAll("\r\n", "\n"),
      })),
      rules: "rules" in example ? (example.rules as readonly OptimizationRule[]) : [],
    })),
);

const startExample = compilationExamples[0];

/** Identifies example snapshots saved by workspaces whose traces had no example ID. */
function resolveLegacyExampleId(trace: CompilationTrace | null): string | undefined {
  const source = trace?.representations.find(
    (representation) => representation.displayName === "Jack",
  );
  if (!source || !("text" in source.content)) {
    return undefined;
  }
  if (source.id === "REP_JACK" && source.content.text === "let a[i] = 5;") {
    return "jack-array-assignment";
  }
  if (source.id === "REP_JACK" && source.content.text === "let x = 2 + 3;") {
    return "jack-optimization-steps";
  }
  // The initial snapshot shows this exact source and its companion class.
  if (
    source.sources[0] === "Main.jack" &&
    source.content.text ===
      "class Main {\n  function int compute() {\n    return Helper.value();\n  }\n}\n" &&
    trace?.representations.some(
      (representation) =>
        representation.displayName === "Jack" && representation.sources[0] === "Helper.jack",
    )
  ) {
    return startExample.id;
  }
  return undefined;
}

/** Shares the download and parsed snapshot between requests for the same example. */
function loadExampleTrace(exampleId: string): Promise<CompilationTrace> {
  const cachedTrace = tracesByExampleId.get(exampleId);
  if (cachedTrace) {
    return cachedTrace;
  }

  const loadTrace = traceLoaders[`./traces/${exampleId}.json`];
  // A missing snapshot must not load a different example under the selected name.
  if (!loadTrace) {
    return Promise.reject(new Error(`Unknown example '${exampleId}'.`));
  }
  const trace = loadTrace()
    .then(deserializeCompilationTrace)
    .catch((error: unknown) => {
      // A failed download must not prevent a later attempt.
      tracesByExampleId.delete(exampleId);
      throw error;
    });
  tracesByExampleId.set(exampleId, trace);
  return trace;
}

export const exampleRepository: ExampleRepository = {
  startExample,
  examples: compilationExamples,
  loadExampleTrace,
  resolveLegacyExampleId,
};
