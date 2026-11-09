import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../domain/model/compilation/OptimizationStep";
import type { Representation } from "../../domain/model/representation/Representation";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
import { JackStage } from "../../domain/model/representation/JackStage";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../domain/services/GraphIndices";

export interface TraceTab {
  readonly key: string;
  readonly label: string;
  readonly representations: readonly Representation[];
  readonly optimizationSourceFile?: string;
}

/** Finds the next open tab, or the previous one when closing the last tab. */
export function findAdjacentTraceTab(
  tabs: readonly TraceTab[],
  tabKey: string,
): TraceTab | undefined {
  const closingIndex = tabs.findIndex((traceTab) => traceTab.key === tabKey);
  // A missing or sole tab has no replacement.
  if (closingIndex < 0 || tabs.length < 2) {
    return undefined;
  }
  return tabs[closingIndex + 1] ?? tabs[closingIndex - 1];
}

/** Creates source and optimization tabs for each file, plus OS and startup tabs. */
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
    if (representation.stage === JackStage.VM && representation.id.startsWith("VM_OS_")) {
      supportingTabs.push({
        key: representation.id,
        label: `${representation.id.slice(6)} (OS)`,
        representations: [representation],
      });
    } else if (representation.stage === JackStage.VM && representation.id === "VM_BOOTSTRAP") {
      supportingTabs.push({
        key: representation.id,
        label: "Bootstrap",
        representations: [representation],
      });
    }
  }
  const optimizedSourceFiles = new Set(
    trace.optimizationSteps.map((optimizationStep) => optimizationStep.sourceFile),
  );
  const sourceTabs: TraceTab[] = [];
  for (const [sourceFile, representations] of sourceRepresentations) {
    sourceTabs.push({ key: `source:${sourceFile}`, label: sourceFile, representations });
    // Only files with optimization steps need a comparison tab.
    if (optimizedSourceFiles.has(sourceFile)) {
      sourceTabs.push({
        key: `optimization:${sourceFile}`,
        label: `Optimizations: ${sourceFile}`,
        representations: [],
        optimizationSourceFile: sourceFile,
      });
    }
  }
  return [...sourceTabs, ...supportingTabs];
}

/** Finds the tab for a fragment's source file or VM module. */
export function resolveFragmentTraceTabKey(
  fragmentId: FragmentId,
  traceTabs: readonly TraceTab[],
  graphIndices: GraphIndices,
): string | undefined {
  const tabKeyByRepresentationId = new Map(
    traceTabs.flatMap((traceTab) =>
      traceTab.representations.map((representation) => [representation.id, traceTab.key] as const),
    ),
  );
  const visitedFragmentIds = new Set<FragmentId>();
  let pendingFragmentIds: readonly FragmentId[] = [fragmentId];
  while (pendingFragmentIds.length > 0) {
    const ownerTabKeys = findFragmentOwnerTabs(
      pendingFragmentIds,
      tabKeyByRepresentationId,
      graphIndices,
    );
    // Return a tab only when all matching fragments belong to the same tab.
    if (ownerTabKeys.size > 0) {
      return ownerTabKeys.size === 1 ? ownerTabKeys.values().next().value : undefined;
    }
    pendingFragmentIds = collectIncomingFragments(
      pendingFragmentIds,
      visitedFragmentIds,
      graphIndices,
    );
  }
  return undefined;
}

/** Finds the tabs that contain the given source or VM fragments. */
function findFragmentOwnerTabs(
  fragmentIds: readonly FragmentId[],
  tabKeyByRepresentationId: ReadonlyMap<RepresentationId, string>,
  graphIndices: GraphIndices,
): ReadonlySet<string> {
  const ownerTabKeys = new Set<string>();
  for (const fragmentId of fragmentIds) {
    const representation = graphIndices.representationByFragmentId.get(fragmentId);
    const ownerTabKey = representation && tabKeyByRepresentationId.get(representation.id);
    // HACK and BINARY are shared by all tabs and cannot identify a file.
    if (ownerTabKey !== undefined) {
      ownerTabKeys.add(ownerTabKey);
    }
  }
  return ownerTabKeys;
}

/** Follows incoming links to find the next fragments to check. */
function collectIncomingFragments(
  fragmentIds: readonly FragmentId[],
  visitedFragmentIds: Set<FragmentId>,
  graphIndices: GraphIndices,
): readonly FragmentId[] {
  const incomingFragmentIds = new Set<FragmentId>();
  for (const fragmentId of fragmentIds) {
    // Skip fragments already checked to avoid following the same links again.
    if (visitedFragmentIds.has(fragmentId)) {
      continue;
    }
    visitedFragmentIds.add(fragmentId);
    for (const relation of graphIndices.incomingRelations.get(fragmentId) ?? []) {
      relation.sources.forEach((sourceFragmentId) => incomingFragmentIds.add(sourceFragmentId));
    }
  }
  return [...incomingFragmentIds].filter((fragmentId) => !visitedFragmentIds.has(fragmentId));
}

/** Shared machine output stays complete. A tab adds only its own available source stages. */
export function belongsToTraceTab(representation: Representation, traceTab: TraceTab): boolean {
  return (
    representation.stage === JackStage.HACK ||
    representation.stage === JackStage.BINARY ||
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
      representation.stage !== JackStage.OPTIMIZED_AST &&
      representation.stage !== JackStage.OPTIMIZED_JACK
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
