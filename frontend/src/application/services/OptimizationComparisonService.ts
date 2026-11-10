import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../domain/model/compilation/OptimizationStep";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import { RelationType } from "../../domain/model/relation/RelationType";
import type { Representation } from "../../domain/model/representation/Representation";
import type { GraphIndices } from "../../domain/services/GraphIndices";

export interface OptimizationComparison {
  readonly beforeRepresentations: readonly Representation[];
  readonly afterRepresentations: readonly Representation[];
  readonly beforeFragments: ReadonlySet<FragmentId>;
  readonly afterFragments: ReadonlySet<FragmentId>;
}

/** Resolves the selected step's views and its changed fragments. */
export function resolveOptimizationComparison(
  trace: CompilationTrace,
  optimizationStep: OptimizationStep,
  graphIndices: GraphIndices,
): OptimizationComparison {
  const beforeRepresentations = optimizationStep.beforeRepresentationIds.map((representationId) =>
    findRepresentation(trace, representationId),
  );
  const afterRepresentations = optimizationStep.afterRepresentationIds.map((representationId) =>
    findRepresentation(trace, representationId),
  );
  const relation = trace.relations.find(
    (candidate) => candidate.id === optimizationStep.relationId,
  );
  // A missing relation cannot identify the changed fragments.
  if (!relation) {
    throw new Error("Optimization relation is missing");
  }
  return {
    beforeRepresentations,
    afterRepresentations,
    beforeFragments: includeMappedFragments(relation.sources, beforeRepresentations, graphIndices),
    afterFragments: includeMappedFragments(relation.targets, afterRepresentations, graphIndices),
  };
}

/** The trace validator guarantees that every step points to existing representations. */
function findRepresentation(trace: CompilationTrace, representationId: string): Representation {
  const representation = trace.representations.find(
    (candidate) => candidate.id === representationId,
  );
  // A missing state cannot be displayed in the comparison.
  if (!representation) {
    throw new Error(`Optimization representation '${representationId}' is missing`);
  }
  return representation;
}

/** Finds mapped changes in every representation on the same side of the step. */
function includeMappedFragments(
  rootFragmentIds: ReadonlySet<FragmentId>,
  representations: readonly Representation[],
  graphIndices: GraphIndices,
): ReadonlySet<FragmentId> {
  const representationIds = new Set(representations.map((representation) => representation.id));
  const changedFragmentIds = new Set(rootFragmentIds);
  const pendingFragmentIds = [...rootFragmentIds];
  while (pendingFragmentIds.length > 0) {
    const fragmentId = pendingFragmentIds.pop()!;
    for (const mappedFragmentId of findMappedFragmentIds(fragmentId, graphIndices)) {
      const representation = graphIndices.representationByFragmentId.get(mappedFragmentId);
      // Only the selected side can contribute fragments to this highlight.
      if (
        !representation ||
        !representationIds.has(representation.id) ||
        changedFragmentIds.has(mappedFragmentId)
      ) {
        continue;
      }
      changedFragmentIds.add(mappedFragmentId);
      pendingFragmentIds.push(mappedFragmentId);
    }
  }
  return changedFragmentIds;
}

/** Follows mappings in either direction to find the same change in other views. */
function findMappedFragmentIds(fragmentId: FragmentId, graphIndices: GraphIndices): FragmentId[] {
  const relations = [
    ...(graphIndices.incomingRelations.get(fragmentId) ?? []),
    ...(graphIndices.outgoingRelations.get(fragmentId) ?? []),
  ];
  return relations
    .filter((relation) => relation.type === RelationType.MAPS_TO)
    .flatMap((relation) => [...relation.sources, ...relation.targets]);
}

/** Restricts selection traversal to the representations in the comparison. */
export function scopeOptimizationGraph(
  graphIndices: GraphIndices,
  comparison: OptimizationComparison,
): GraphIndices {
  const representations = [...comparison.beforeRepresentations, ...comparison.afterRepresentations];
  // Only fragments of the comparison representations are available for selection.
  const comparisonRepresentationFragmentIds = new Set(
    representations.flatMap((representation) =>
      representation.fragments.map((fragment) => fragment.id),
    ),
  );
  const fragmentById = new Map(
    [...graphIndices.fragmentById].filter(([fragmentId]) =>
      comparisonRepresentationFragmentIds.has(fragmentId),
    ),
  );
  const representationByFragmentId = new Map(
    [...graphIndices.representationByFragmentId].filter(([fragmentId]) =>
      comparisonRepresentationFragmentIds.has(fragmentId),
    ),
  );
  const containsOnlyVisibleFragments = (relation: {
    sources: ReadonlySet<FragmentId>;
    targets: ReadonlySet<FragmentId>;
  }): boolean =>
    [...relation.sources, ...relation.targets].every((fragmentId) =>
      comparisonRepresentationFragmentIds.has(fragmentId),
    );
  const incomingRelations = new Map(
    [...graphIndices.incomingRelations]
      .filter(([fragmentId]) => comparisonRepresentationFragmentIds.has(fragmentId))
      .map(([fragmentId, relations]) => [
        fragmentId,
        relations.filter(containsOnlyVisibleFragments),
      ]),
  );
  const outgoingRelations = new Map(
    [...graphIndices.outgoingRelations]
      .filter(([fragmentId]) => comparisonRepresentationFragmentIds.has(fragmentId))
      .map(([fragmentId, relations]) => [
        fragmentId,
        relations.filter(containsOnlyVisibleFragments),
      ]),
  );
  const parentByFragmentId = new Map(
    [...graphIndices.parentByFragmentId].filter(
      ([child, parent]) =>
        comparisonRepresentationFragmentIds.has(child) &&
        comparisonRepresentationFragmentIds.has(parent),
    ),
  );
  const childrenByFragmentId = new Map(
    [...graphIndices.childrenByFragmentId]
      .filter(([fragmentId]) => comparisonRepresentationFragmentIds.has(fragmentId))
      .map(([fragmentId, children]) => [
        fragmentId,
        children.filter((child) => comparisonRepresentationFragmentIds.has(child)),
      ]),
  );
  return {
    fragmentById,
    representationByFragmentId,
    incomingRelations,
    outgoingRelations,
    parentByFragmentId,
    childrenByFragmentId,
  };
}
