import type { FragmentId } from "../fragment/FragmentId.ts";
import type { RelationId } from "../relation/RelationId.ts";

/**
 * Holds the mutable state shared during graph traversal.
 */
export interface TraversalState {
  readonly fragments: Set<FragmentId>;
  readonly contextualFragments: Set<FragmentId>;
  readonly relations: Set<RelationId>;
}
