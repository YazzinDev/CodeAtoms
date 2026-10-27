import type { FragmentIdSet } from "../fragment/FragmentIdSet";
import type { RelationId } from "../relation/RelationId";

/**
 * Contains the fragments and relations reached during graph traversal.
 */
export interface TraversalResult {
  readonly fragments: FragmentIdSet;
  readonly contextualFragments: FragmentIdSet;
  readonly relations: ReadonlySet<RelationId>;
}
