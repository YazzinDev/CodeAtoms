import { useMemo } from "react";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { TraversalResult } from "../../domain/model/navigation/TraversalResult";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { traverseBackward, traverseForward } from "../../domain/services/GraphTraversal";

export interface RelatedFragments {
  readonly directFragmentIds: ReadonlySet<FragmentId>;
  readonly contextualFragmentIds: ReadonlySet<FragmentId>;
}

/**
 * Resolves direct and contextual transformation relationships
 * for a starting fragment, including the fragment itself.
 */
export function resolveRelatedFragments(
  graphIndices: GraphIndices,
  startingFragmentId: FragmentId | null,
): RelatedFragments {
  const directFragmentIds: Set<FragmentId> = new Set<FragmentId>();
  const contextualFragmentIds: Set<FragmentId> = new Set<FragmentId>();

  if (startingFragmentId === null) {
    return { directFragmentIds, contextualFragmentIds };
  }

  const forwardResult: TraversalResult = traverseForward(startingFragmentId, graphIndices);
  const backwardResult: TraversalResult = traverseBackward(startingFragmentId, graphIndices);

  const traversalResults: TraversalResult[] = [forwardResult, backwardResult];

  for (const result of traversalResults) {
    for (const fragmentId of result.fragments) {
      directFragmentIds.add(fragmentId);
    }

    for (const fragmentId of result.contextualFragments) {
      contextualFragmentIds.add(fragmentId);
    }
  }

  // Direct reachability takes precedence over contextual reachability.
  for (const fragmentId of directFragmentIds) {
    contextualFragmentIds.delete(fragmentId);
  }

  return { directFragmentIds, contextualFragmentIds };
}

/**
 * Resolves direct and contextual transformation relationships
 * for a selection or preview fragment, including the fragment itself.
 */
export function useRelatedFragments(
  graphIndices: GraphIndices,
  startingFragmentId: FragmentId | null,
): RelatedFragments {
  return useMemo(
    () => resolveRelatedFragments(graphIndices, startingFragmentId),
    [graphIndices, startingFragmentId],
  );
}
