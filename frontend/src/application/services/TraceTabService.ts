import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../domain/model/compilation/OptimizationStep";
import type { Representation } from "../../domain/model/representation/Representation";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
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

/** Builds tabs from the source names assigned to each representation. */
export function buildTraceTabs(trace: CompilationTrace): readonly TraceTab[] {
  const representationsBySource = new Map<string, Representation[]>();
  for (const representation of trace.representations) {
    for (const sourceName of representation.sources) {
      const sourceRepresentations = representationsBySource.get(sourceName) ?? [];
      sourceRepresentations.push(representation);
      representationsBySource.set(sourceName, sourceRepresentations);
    }
  }
  const optimizedSources = new Set(trace.optimizationSteps.map((step) => step.sourceFile));
  const tabs: TraceTab[] = [];
  for (const [sourceName, representations] of representationsBySource) {
    tabs.push({ key: `source:${sourceName}`, label: sourceName, representations });
    if (optimizedSources.has(sourceName)) {
      tabs.push({
        key: `optimization:${sourceName}`,
        label: `Optimizations: ${sourceName}`,
        representations: [],
        optimizationSourceFile: sourceName,
      });
    }
  }
  return tabs;
}

/** Finds the source tab for a fragment through its owning representation or relations. */
export function resolveFragmentTraceTabKey(
  fragmentId: FragmentId,
  traceTabs: readonly TraceTab[],
  graphIndices: GraphIndices,
): string | undefined {
  const tabKeysByRepresentationId = indexSourceTabs(traceTabs);
  const visitedFragmentIds = new Set<FragmentId>();
  let pendingFragmentIds: readonly FragmentId[] = [fragmentId];
  while (pendingFragmentIds.length > 0) {
    const ownerTabKeys = findFragmentOwnerTabs(
      pendingFragmentIds,
      tabKeysByRepresentationId,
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

/** Shared output needs provenance to identify its source tab. */
function indexSourceTabs(
  traceTabs: readonly TraceTab[],
): ReadonlyMap<RepresentationId, ReadonlySet<string>> {
  const tabKeysByRepresentationId = new Map<RepresentationId, Set<string>>();
  for (const traceTab of traceTabs) {
    const localRepresentations = traceTab.representations.filter(
      (representation) => representation.sources.length <= 1,
    );
    for (const representation of localRepresentations) {
      const tabKeys = tabKeysByRepresentationId.get(representation.id) ?? new Set<string>();
      tabKeys.add(traceTab.key);
      tabKeysByRepresentationId.set(representation.id, tabKeys);
    }
  }
  return tabKeysByRepresentationId;
}

/** Finds the tabs that contain the given fragments. */
function findFragmentOwnerTabs(
  fragmentIds: readonly FragmentId[],
  tabKeysByRepresentationId: ReadonlyMap<RepresentationId, ReadonlySet<string>>,
  graphIndices: GraphIndices,
): ReadonlySet<string> {
  const ownerTabKeys = new Set<string>();
  for (const fragmentId of fragmentIds) {
    const representation = graphIndices.representationByFragmentId.get(fragmentId);
    const representationTabKeys =
      representation && tabKeysByRepresentationId.get(representation.id);
    if (representationTabKeys !== undefined) {
      representationTabKeys.forEach((tabKey) => ownerTabKeys.add(tabKey));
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

/** Checks whether the representation belongs to the selected source tab. */
export function belongsToTraceTab(representation: Representation, traceTab: TraceTab): boolean {
  return traceTab.representations.includes(representation);
}

/** Keeps intermediate states in the trace while showing the final results in the main view. */
export function selectMainViewRepresentations(trace: CompilationTrace): readonly Representation[] {
  const optimizationResultIds = new Set<RepresentationId>();
  const initialRepresentationIds = new Set<RepresentationId>();
  const finalOptimizationBySource = new Map<string, OptimizationStep>();
  for (const optimizationStep of trace.optimizationSteps) {
    // The first before state stays visible alongside the final results.
    if (!finalOptimizationBySource.has(optimizationStep.sourceFile)) {
      optimizationStep.beforeRepresentationIds.forEach((representationId) =>
        initialRepresentationIds.add(representationId),
      );
    }
    optimizationStep.afterRepresentationIds.forEach((representationId) =>
      optimizationResultIds.add(representationId),
    );
    finalOptimizationBySource.set(optimizationStep.sourceFile, optimizationStep);
  }
  const finalOptimizationResultIds = new Set(
    [...finalOptimizationBySource.values()].flatMap(
      (optimizationStep) => optimizationStep.afterRepresentationIds,
    ),
  );
  return trace.representations.filter((representation) => {
    return (
      initialRepresentationIds.has(representation.id) ||
      !optimizationResultIds.has(representation.id) ||
      finalOptimizationResultIds.has(representation.id)
    );
  });
}
