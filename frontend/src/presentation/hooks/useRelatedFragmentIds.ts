import { useMemo } from "react";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { TraversalResult } from "../../domain/model/navigation/TraversalResult";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { traverseRepresentationsBreadthFirst } from "../../domain/services/GraphTraversal";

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
  // Without a selection or preview, none of the viewers should highlight related fragments.
  if (startingFragmentId === null) {
    return { directFragmentIds: new Set(), contextualFragmentIds: new Set() };
  }

  const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
    startingFragmentId,
    graphIndices,
  );
  return {
    directFragmentIds: traversalResult.fragments,
    contextualFragmentIds: traversalResult.contextualFragments,
  };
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
