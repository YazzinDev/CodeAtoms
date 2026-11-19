import type { CompilationTrace } from "../model/compilation/CompilationTrace";
import type { Fragment } from "../model/fragment/Fragment";
import type { FragmentId } from "../model/fragment/FragmentId";
import type { FragmentIdSet } from "../model/fragment/FragmentIdSet";
import type { Relation } from "../model/relation/Relation";
import type { Representation } from "../model/representation/Representation";
import type { GraphIndices } from "./GraphIndices";
import { RelationType } from "../model/relation/RelationType.ts";

/**
 * Builds fragment and relation indices for a validated trace without modifying it.
 * API, file and database readers validate traces before passing them to the workbench.
 */
export function buildGraphIndices(
  trace: Pick<CompilationTrace, "representations" | "relations">,
): GraphIndices {
  // Fragment Indices
  const fragmentById = new Map<FragmentId, Fragment>();
  const representationByFragmentId = new Map<FragmentId, Representation>();

  const incomingRelations = new Map<FragmentId, Relation[]>();
  const outgoingRelations = new Map<FragmentId, Relation[]>();

  const parentByFragmentId = new Map<FragmentId, FragmentId>();
  const childrenByFragmentId = new Map<FragmentId, FragmentId[]>();

  indexFragments(trace.representations, fragmentById, representationByFragmentId);
  indexRelations(trace.relations, incomingRelations, outgoingRelations);
  indexContainmentRelations(trace.relations, parentByFragmentId, childrenByFragmentId);

  return {
    fragmentById,
    representationByFragmentId,
    incomingRelations,
    outgoingRelations,
    parentByFragmentId,
    childrenByFragmentId,
  };
}

/**
 * Indexes fragments and their owning representations.
 */
function indexFragments(
  representations: readonly Representation[],
  fragmentById: Map<FragmentId, Fragment>,
  representationByFragmentId: Map<FragmentId, Representation>,
): void {
  for (const representation of representations) {
    for (const fragment of representation.fragments) {
      fragmentById.set(fragment.id, fragment);
      representationByFragmentId.set(fragment.id, representation);
    }
  }
}

/**
 * Indexes relations by source (outgoing) and target (incoming).
 */
function indexRelations(
  relations: readonly Relation[],
  incomingRelations: Map<FragmentId, Relation[]>,
  outgoingRelations: Map<FragmentId, Relation[]>,
): void {
  for (const relation of relations) {
    addRelationForFragments(relation.sources, relation, outgoingRelations);
    addRelationForFragments(relation.targets, relation, incomingRelations);
  }
}

/**
 * Associates a relation with every given fragment while preserving existing entries.
 */
function addRelationForFragments(
  fragmentIds: FragmentIdSet,
  relation: Relation,
  index: Map<FragmentId, Relation[]>,
): void {
  for (const fragmentId of fragmentIds) {
    const relations = index.get(fragmentId) ?? [];
    relations.push(relation); // Keep every relation that refers to this fragment.
    index.set(fragmentId, relations); // Store the array even when this is the first relation.
  }
}

/**
 * Indexes direct parent-child relationships from CONTAINS relations.
 */
function indexContainmentRelations(
  relations: readonly Relation[],
  parentByFragmentId: Map<FragmentId, FragmentId>,
  childrenByFragmentId: Map<FragmentId, FragmentId[]>,
): void {
  for (const relation of relations) {
    if (relation.type !== RelationType.CONTAINS) {
      continue;
    }

    const [parentId] = relation.sources; // Validation guarantees exactly one parent.
    const children = childrenByFragmentId.get(parentId) ?? [];

    for (const childId of relation.targets) {
      parentByFragmentId.set(childId, parentId);
      children.push(childId);
    }

    childrenByFragmentId.set(parentId, children);
  }
}
