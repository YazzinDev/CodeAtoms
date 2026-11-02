import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../domain/model/compilation/OptimizationStep";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import { RelationType } from "../../domain/model/relation/RelationType";
import type { Relation } from "../../domain/model/relation/Relation";
import type { Representation } from "../../domain/model/representation/Representation";
import type { GraphIndices } from "../../domain/services/GraphIndices";

export interface OptimizationComparison {
  readonly beforeJack: Representation;
  readonly beforeAst: Representation;
  readonly afterAst: Representation;
  readonly afterJack: Representation;
  readonly beforeFragments: ReadonlySet<FragmentId>;
  readonly afterFragments: ReadonlySet<FragmentId>;
}

/** Resolves the selected step's four views and its changed fragments. */
export function resolveOptimizationComparison(
  trace: CompilationTrace,
  optimizationStep: OptimizationStep,
  graphIndices: GraphIndices,
): OptimizationComparison {
  // Each step identifies the JACK and AST states shown on both sides.
  const beforeJack = findRepresentation(trace, optimizationStep.beforeJack);
  const beforeAst = findRepresentation(trace, optimizationStep.beforeAst);
  const afterAst = findRepresentation(trace, optimizationStep.afterAst);
  const afterJack = findRepresentation(trace, optimizationStep.afterJack);

  // The optimization relation identifies the changed AST fragments.
  const relation = trace.relations.find(
    (candidate) => candidate.id === optimizationStep.relationId,
  );
  if (!relation) {
    throw new Error("Optimization relation is missing");
  }

  // Sources mark the before side and targets mark the after side.
  // Include the matching JACK fragments so both views mark the same change.
  return {
    beforeJack,
    beforeAst,
    afterAst,
    afterJack,
    beforeFragments: includeMappedJackFragments(relation.sources, beforeJack, graphIndices),
    afterFragments: includeMappedJackFragments(relation.targets, afterJack, graphIndices),
  };
}

/** The trace validator guarantees that every step points to existing representations. */
function findRepresentation(trace: CompilationTrace, representationId: string): Representation {
  const representation = trace.representations.find(
    (candidate) => candidate.id === representationId,
  );
  if (!representation) {
    throw new Error(`Optimization representation '${representationId}' is missing`);
  }
  return representation;
}

/** JACK mappings can point in either direction depending on whether the source was rendered. */
function includeMappedJackFragments(
  astFragmentIds: ReadonlySet<FragmentId>,
  jackRepresentation: Representation,
  graphIndices: GraphIndices,
): ReadonlySet<FragmentId> {
  const changedFragmentIds = new Set(astFragmentIds);
  for (const astFragmentId of astFragmentIds) {
    // JACK mappings can lead into or out of the AST fragment.
    const fragmentRelations = [
      ...(graphIndices.incomingRelations.get(astFragmentId) ?? []),
      ...(graphIndices.outgoingRelations.get(astFragmentId) ?? []),
    ];
    for (const fragmentRelation of fragmentRelations) {
      addMappedJackFragments(
        fragmentRelation,
        jackRepresentation,
        graphIndices,
        changedFragmentIds,
      );
    }
  }
  return changedFragmentIds;
}

/** Adds only mappings into the JACK view for this side of the step. */
function addMappedJackFragments(
  fragmentRelation: Relation,
  jackRepresentation: Representation,
  graphIndices: GraphIndices,
  changedFragmentIds: Set<FragmentId>,
): void {
  if (fragmentRelation.type !== RelationType.MAPS_TO) {
    return;
  }
  for (const fragmentId of [...fragmentRelation.sources, ...fragmentRelation.targets]) {
    // Only the JACK representation for this side belongs in the comparison.
    if (graphIndices.representationByFragmentId.get(fragmentId)?.id === jackRepresentation.id) {
      changedFragmentIds.add(fragmentId);
    }
  }
}

/** Restricts selection traversal to the four representations of the selected step. */
export function scopeOptimizationGraph(
  graphIndices: GraphIndices,
  comparison: OptimizationComparison,
): GraphIndices {
  const representations = [
    comparison.beforeJack,
    comparison.beforeAst,
    comparison.afterAst,
    comparison.afterJack,
  ];
  // Only fragments of the four comparison representations are available for selection.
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
    astFragmentIds: new Set(
      [...graphIndices.astFragmentIds].filter((fragmentId) =>
        comparisonRepresentationFragmentIds.has(fragmentId),
      ),
    ),
  };
}
