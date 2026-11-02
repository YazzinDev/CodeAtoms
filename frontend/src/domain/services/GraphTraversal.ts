import type { FragmentId } from "../model/fragment/FragmentId";
import { TraversalDirection } from "../model/navigation/TraversalDirection";
import type { TraversalResult } from "../model/navigation/TraversalResult";
import type { TraversalState } from "../model/navigation/TraversalState";
import type { Relation } from "../model/relation/Relation";
import type { RepresentationId } from "../model/representation/RepresentationId";
import type { GraphIndices } from "./GraphIndices";
import {
  findDirectionalTransformingRelations,
  findDescendantsWithOutgoingMappings,
  findNearestTransformingParent,
} from "./GraphNavigation";

interface FragmentVisit {
  readonly fragmentId: FragmentId;
  readonly isContextual: boolean;
}

interface DirectAndContextualFragments {
  readonly fragments: Set<FragmentId>;
  readonly contextualFragments: Set<FragmentId>;
}

interface TransformationSearchResult {
  readonly traversalResult: TraversalState;
  readonly foundDirectAndContextualFragmentsByRepresentation: Map<
    RepresentationId,
    DirectAndContextualFragments
  >;
}

/**
 * Uses breadth-first search (BFS) across representations to find fragments for selection and preview.
 * Each queue entry holds one representation's matching fragments. Visiting it once prevents return paths from selecting siblings.
 */
export function traverseRepresentationsBreadthFirst(
  startingFragmentId: FragmentId,
  graphIndices: GraphIndices,
): TraversalResult {
  const traversalResult: TraversalState = {
    fragments: new Set(),
    contextualFragments: new Set(),
    relations: new Set(),
  };
  const startingRepresentationId: RepresentationId | undefined =
    graphIndices.representationByFragmentId.get(startingFragmentId)?.id;
  // A missing fragment cannot contribute a selection or a route to another representation.
  if (startingRepresentationId === undefined) {
    return traversalResult;
  }

  // Mark representations when they enter the queue so only the first route can reach them.
  const discoveredRepresentationIds = new Set<RepresentationId>();
  discoveredRepresentationIds.add(startingRepresentationId);
  // Start the queue with the selected fragment in its own representation.
  const representationFragmentsQueue: DirectAndContextualFragments[] = [
    {
      fragments: new Set([startingFragmentId]),
      contextualFragments: new Set(),
    },
  ];
  // The array iterator also visits appended neighbors, preserving breadth-first order.
  for (const fragmentsOfRepresentationToVisit of representationFragmentsQueue) {
    // Collect matches in both directions before scheduling neighboring representations.
    const transformationSearchResult = searchTransformationMappings(
      fragmentsOfRepresentationToVisit,
      graphIndices,
      discoveredRepresentationIds,
    );
    mergeTraversalResult(traversalResult, transformationSearchResult.traversalResult);
    const foundFragmentsByRepresentation =
      transformationSearchResult.foundDirectAndContextualFragmentsByRepresentation;
    // Sort IDs so equally short routes choose the same path regardless of relation order.
    for (const representationId of [...foundFragmentsByRepresentation.keys()].sort()) {
      discoveredRepresentationIds.add(representationId);
      representationFragmentsQueue.push(foundFragmentsByRepresentation.get(representationId)!);
    }
  }
  return traversalResult;
}

/** Searches outgoing and incoming mappings of one representation's fragments to reach both branches in the BFS. */
function searchTransformationMappings(
  fragmentsOfRepresentationToVisit: DirectAndContextualFragments,
  graphIndices: GraphIndices,
  discoveredRepresentationIds: ReadonlySet<RepresentationId>,
): TransformationSearchResult {
  const foundDirectAndContextualFragmentsByRepresentation = new Map<
    RepresentationId,
    DirectAndContextualFragments
  >();
  const traversalResult: TraversalState = {
    fragments: new Set(),
    contextualFragments: new Set(),
    relations: new Set(),
  };
  // Keep parent context local to its direction so it cannot also select the parent's other outputs.
  for (const direction of [TraversalDirection.FORWARD, TraversalDirection.BACKWARD]) {
    const directionSearchResult = searchFragmentMappingsInDirection(
      fragmentsOfRepresentationToVisit,
      direction,
      graphIndices,
      discoveredRepresentationIds,
    );
    mergeDirectionalFragments(
      foundDirectAndContextualFragmentsByRepresentation,
      directionSearchResult.foundDirectAndContextualFragmentsByRepresentation,
    );
    mergeTraversalResult(traversalResult, directionSearchResult.traversalResult);
  }
  return { traversalResult, foundDirectAndContextualFragmentsByRepresentation };
}

/** Resolves each fragment's mappings in one direction before collecting matches in neighboring representations. */
function searchFragmentMappingsInDirection(
  directAndContextualFragments: DirectAndContextualFragments,
  direction: TraversalDirection,
  graphIndices: GraphIndices,
  discoveredRepresentationIds: ReadonlySet<RepresentationId>,
): TransformationSearchResult {
  const foundDirectAndContextualFragmentsByRepresentation = new Map<
    RepresentationId,
    DirectAndContextualFragments
  >();
  const traversalResult: TraversalState = {
    fragments: new Set(),
    contextualFragments: new Set(),
    relations: new Set(),
  };
  const fragmentsToSearch: readonly FragmentVisit[] = [
    ...Array.from(directAndContextualFragments.fragments, (fragmentId) => ({
      fragmentId,
      isContextual: false,
    })),
    ...Array.from(directAndContextualFragments.contextualFragments, (fragmentId) => ({
      fragmentId,
      isContextual: true,
    })),
  ];
  for (const fragmentVisit of fragmentsToSearch) {
    addDirectOrContextualFragment(traversalResult, fragmentVisit);
    const mappedFragments: readonly FragmentVisit[] = resolveMappedFragments(
      fragmentVisit,
      direction,
      graphIndices,
      discoveredRepresentationIds,
    );
    for (const mappedFragment of mappedFragments) {
      followFragmentMappings(
        mappedFragment,
        direction,
        graphIndices,
        discoveredRepresentationIds,
        foundDirectAndContextualFragmentsByRepresentation,
        traversalResult,
      );
    }
  }
  return { traversalResult, foundDirectAndContextualFragmentsByRepresentation };
}

/** Combines traversal results while preserving direct matches and all recorded relations. */
function mergeTraversalResult(
  combinedTraversalResult: TraversalState,
  additionalTraversalResult: TraversalState,
): void {
  for (const fragmentId of additionalTraversalResult.fragments) {
    addDirectOrContextualFragment(combinedTraversalResult, { fragmentId, isContextual: false });
  }
  for (const fragmentId of additionalTraversalResult.contextualFragments) {
    addDirectOrContextualFragment(combinedTraversalResult, { fragmentId, isContextual: true });
  }
  for (const relationId of additionalTraversalResult.relations) {
    combinedTraversalResult.relations.add(relationId);
  }
}

/** Combines both directions while keeping direct matches ahead of contextual matches. */
function mergeDirectionalFragments(
  foundDirectAndContextualFragmentsByRepresentation: Map<
    RepresentationId,
    DirectAndContextualFragments
  >,
  fragmentsFoundInDirectionByRepresentation: ReadonlyMap<
    RepresentationId,
    DirectAndContextualFragments
  >,
): void {
  for (const [
    representationId,
    fragmentsFoundInDirection,
  ] of fragmentsFoundInDirectionByRepresentation) {
    const combinedFragments = foundDirectAndContextualFragmentsByRepresentation.get(
      representationId,
    ) ?? {
      fragments: new Set<FragmentId>(),
      contextualFragments: new Set<FragmentId>(),
    };
    for (const fragmentId of fragmentsFoundInDirection.fragments) {
      addDirectOrContextualFragment(combinedFragments, { fragmentId, isContextual: false });
    }
    for (const fragmentId of fragmentsFoundInDirection.contextualFragments) {
      addDirectOrContextualFragment(combinedFragments, { fragmentId, isContextual: true });
    }
    foundDirectAndContextualFragmentsByRepresentation.set(representationId, combinedFragments);
  }
}

/** Records the mapped fragment and follows its relations while preserving direct or contextual matching. */
function followFragmentMappings(
  fragmentVisit: FragmentVisit,
  direction: TraversalDirection,
  graphIndices: GraphIndices,
  discoveredRepresentationIds: ReadonlySet<RepresentationId>,
  foundDirectAndContextualFragmentsByRepresentation: Map<
    RepresentationId,
    DirectAndContextualFragments
  >,
  traversalResult: TraversalState,
): void {
  addDirectOrContextualFragment(traversalResult, fragmentVisit);
  const transformingRelations: readonly Relation[] = findDirectionalTransformingRelations(
    fragmentVisit.fragmentId,
    direction,
    graphIndices,
  );
  for (const relation of transformingRelations) {
    collectMappedFragments(
      relation,
      fragmentVisit.isContextual,
      direction,
      graphIndices,
      discoveredRepresentationIds,
      foundDirectAndContextualFragmentsByRepresentation,
      traversalResult,
    );
  }
}

/** Reads the opposite side of one mapping and groups its fragments by representation for the next BFS visits. */
function collectMappedFragments(
  relation: Relation,
  isContextual: boolean,
  direction: TraversalDirection,
  graphIndices: GraphIndices,
  discoveredRepresentationIds: ReadonlySet<RepresentationId>,
  foundDirectAndContextualFragmentsByRepresentation: Map<
    RepresentationId,
    DirectAndContextualFragments
  >,
  traversalResult: TraversalState,
): void {
  const mappedFragmentIds =
    direction === TraversalDirection.FORWARD ? relation.targets : relation.sources;
  for (const mappedFragmentId of mappedFragmentIds) {
    const mappedRepresentationId: RepresentationId =
      graphIndices.representationByFragmentId.get(mappedFragmentId)!.id;
    // A representation already in the BFS queue keeps its first route so a return path cannot add sibling fragments.
    if (discoveredRepresentationIds.has(mappedRepresentationId)) {
      continue;
    }
    const mappedDirectAndContextualFragments: DirectAndContextualFragments =
      foundDirectAndContextualFragmentsByRepresentation.get(mappedRepresentationId) ?? {
        fragments: new Set(),
        contextualFragments: new Set(),
      };
    addDirectOrContextualFragment(mappedDirectAndContextualFragments, {
      fragmentId: mappedFragmentId,
      isContextual,
    });
    foundDirectAndContextualFragmentsByRepresentation.set(
      mappedRepresentationId,
      mappedDirectAndContextualFragments,
    );
    traversalResult.relations.add(relation.id);
  }
}

/**
 * Resolves direct mappings and context for one search direction.
 * A mapped parent can add context in representations not reached by the fragment itself.
 * Without a mapping, mapped descendants take priority over the nearest mapped parent as context.
 */
function resolveMappedFragments(
  fragmentVisit: FragmentVisit,
  direction: TraversalDirection,
  graphIndices: GraphIndices,
  discoveredRepresentationIds: ReadonlySet<RepresentationId>,
): readonly FragmentVisit[] {
  const transformingRelations: readonly Relation[] = findDirectionalTransformingRelations(
    fragmentVisit.fragmentId,
    direction,
    graphIndices,
  );
  // Keep direct mappings and look for parent context in other representations.
  if (transformingRelations.length > 0) {
    // Exclude representations already reached or directly mapped by this fragment.
    const mappedRepresentationIds = new Set(discoveredRepresentationIds);
    for (const relation of transformingRelations) {
      const mappedFragmentIds =
        direction === TraversalDirection.FORWARD ? relation.targets : relation.sources;
      for (const mappedFragmentId of mappedFragmentIds) {
        const representation = graphIndices.representationByFragmentId.get(mappedFragmentId);
        if (representation) {
          mappedRepresentationIds.add(representation.id);
        }
      }
    }
    const parentFragmentId = findNearestTransformingParent(
      fragmentVisit.fragmentId,
      graphIndices,
      direction,
      mappedRepresentationIds,
    );
    // Parent mappings describe surrounding context, not a direct replacement.
    return parentFragmentId === undefined
      ? [fragmentVisit]
      : [fragmentVisit, { fragmentId: parentFragmentId, isContextual: true }];
  }
  const mappedDescendants: readonly FragmentId[] =
    direction === TraversalDirection.FORWARD
      ? findDescendantsWithOutgoingMappings(fragmentVisit.fragmentId, graphIndices)
      : [];
  // Prefer the selected block's own outputs over a broader mapping from one of its parents.
  if (mappedDescendants.length > 0) {
    return mappedDescendants.map((fragmentId) => ({
      fragmentId,
      isContextual: fragmentVisit.isContextual,
    }));
  }
  const parentFragmentId: FragmentId | undefined = findNearestTransformingParent(
    fragmentVisit.fragmentId,
    graphIndices,
    direction,
    new Set(),
  );
  // Without a mapped ancestor, there is no surrounding context to follow in this direction.
  if (parentFragmentId === undefined) {
    return [];
  }
  return [{ fragmentId: parentFragmentId, isContextual: true }];
}

/** Keeps direct matches separate from context, with direct matches taking precedence. */
function addDirectOrContextualFragment(
  directAndContextualFragments: DirectAndContextualFragments,
  fragmentVisit: FragmentVisit,
): void {
  const { fragmentId, isContextual } = fragmentVisit;
  // A direct match must not be weakened by another route that reaches the same fragment as context.
  if (directAndContextualFragments.fragments.has(fragmentId)) {
    return;
  }
  // Keep surrounding code separate so the viewers can distinguish it from direct matches.
  if (isContextual) {
    directAndContextualFragments.contextualFragments.add(fragmentId);
  } else {
    directAndContextualFragments.contextualFragments.delete(fragmentId);
    directAndContextualFragments.fragments.add(fragmentId);
  }
}
