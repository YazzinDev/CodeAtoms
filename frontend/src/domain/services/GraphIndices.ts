import type { Fragment } from "../model/fragment/Fragment";
import type { FragmentId } from "../model/fragment/FragmentId";
import type { Relation } from "../model/relation/Relation";
import type { Representation } from "../model/representation/Representation";

/**
 * Lookup indices derived from a CompilationTrace for efficient graph navigation.
 */
export interface GraphIndices {
  readonly fragmentById: ReadonlyMap<FragmentId, Fragment>;
  readonly representationByFragmentId: ReadonlyMap<FragmentId, Representation>;

  readonly incomingRelations: ReadonlyMap<FragmentId, readonly Relation[]>;
  readonly outgoingRelations: ReadonlyMap<FragmentId, readonly Relation[]>;

  readonly parentByFragmentId: ReadonlyMap<FragmentId, FragmentId>;
  readonly childrenByFragmentId: ReadonlyMap<FragmentId, readonly FragmentId[]>;

  readonly astFragmentIds: ReadonlySet<FragmentId>;
}
