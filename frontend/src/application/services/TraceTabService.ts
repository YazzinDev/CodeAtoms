import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../domain/model/compilation/OptimizationStep";
import type { Representation } from "../../domain/model/representation/Representation";
import { Stage } from "../../domain/model/representation/Stage";

export interface TraceTab {
  readonly key: string;
  readonly label: string;
  readonly representations: readonly Representation[];
  readonly optimizationSourceFile?: string;
}

/** Project files and stored OS modules get separate views without inventing source documents. */
export function buildTraceTabs(trace: CompilationTrace): readonly TraceTab[] {
  const sourceRepresentations = new Map<string, Representation[]>();
  const supportingTabs: TraceTab[] = [];
  for (const representation of trace.representations) {
    // All stages of a submitted file share one tab.
    if (representation.sourceFile !== undefined) {
      const fileRepresentations = sourceRepresentations.get(representation.sourceFile) ?? [];
      fileRepresentations.push(representation);
      sourceRepresentations.set(representation.sourceFile, fileRepresentations);
      continue;
    }
    // Stored VM modules have no submitted JACK source. Their trace IDs identify OS and startup modules.
    if (representation.stage === Stage.VM && representation.id.startsWith("VM_OS_")) {
      supportingTabs.push({
        key: representation.id,
        label: `${representation.id.slice(6)} (OS)`,
        representations: [representation],
      });
    } else if (representation.stage === Stage.VM && representation.id === "VM_BOOTSTRAP") {
      supportingTabs.push({
        key: representation.id,
        label: "Bootstrap",
        representations: [representation],
      });
    }
  }
  const sourceTabs: TraceTab[] = [...sourceRepresentations].map(
    ([sourceFile, representations]) => ({
      key: `source:${sourceFile}`,
      label: sourceFile,
      representations,
    }),
  );
  return [...sourceTabs, ...supportingTabs];
}

/** Shared machine output stays complete. A tab adds only its own available source stages. */
export function belongsToTraceTab(representation: Representation, traceTab: TraceTab): boolean {
  return (
    representation.stage === Stage.HACK ||
    representation.stage === Stage.BINARY ||
    traceTab.representations.includes(representation)
  );
}

/** Keeps intermediate states in the trace while showing only the final pair in the main view. */
export function selectMainViewRepresentations(
  trace: CompilationTrace,
  traceTab?: TraceTab,
): readonly Representation[] {
  const finalOptimizationBySource = new Map<string, OptimizationStep>();
  for (const optimizationStep of trace.optimizationSteps) {
    finalOptimizationBySource.set(optimizationStep.sourceFile, optimizationStep);
  }

  return trace.representations.filter((representation) => {
    // A file tab shows its own stages and the shared machine output.
    if (traceTab && !belongsToTraceTab(representation, traceTab)) {
      return false;
    }
    // Source, VM and machine stages do not have intermediate optimization states.
    if (
      representation.stage !== Stage.OPTIMIZED_AST &&
      representation.stage !== Stage.OPTIMIZED_JACK
    ) {
      return true;
    }
    const finalOptimization =
      representation.sourceFile === undefined
        ? undefined
        : finalOptimizationBySource.get(representation.sourceFile);
    return (
      representation.id === finalOptimization?.afterAst ||
      representation.id === finalOptimization?.afterJack
    );
  });
}
