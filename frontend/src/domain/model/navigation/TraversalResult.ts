import type { FragmentIdSet } from "../fragment/FragmentIdSet";

/**
 * Contains the direct and contextual fragments reached during graph traversal.
 */
export interface TraversalResult {
  readonly fragments: FragmentIdSet;
  readonly contextualFragments: FragmentIdSet;
}
