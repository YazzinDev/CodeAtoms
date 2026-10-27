import type { CompilationTrace } from "../model/compilation/CompilationTrace";
import type { Fragment } from "../model/fragment/Fragment";
import type { FragmentId } from "../model/fragment/FragmentId";
import type { FragmentIdSet } from "../model/fragment/FragmentIdSet";
import type { Relation } from "../model/relation/Relation";
import type { Representation } from "../model/representation/Representation";
import type { TreeNode } from "../model/representation/content/TreeNode";
import { Stage } from "../model/representation/Stage";
import type { GraphIndices } from "./GraphIndices";
import { RelationType } from "../model/relation/RelationType.ts";
import { validateCompilationTrace } from "./TraceValidator";

/**
 * Builds fragment and relation indices without modifying the original trace.
 * Enforces metamodel integrity validation before index construction.
 */
export function buildGraphIndices(trace: CompilationTrace): GraphIndices {
  validateCompilationTrace(trace);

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

  const astFragmentIds = indexAstFragments(trace.representations, fragmentById);

  return {
    fragmentById,
    representationByFragmentId,
    incomingRelations,
    outgoingRelations,
    parentByFragmentId,
    childrenByFragmentId,
    astFragmentIds,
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

/**
 * Indexes AST node IDs from the regular AST representation (Stage.AST).
 * Note: Only Stage.AST is used (not Stage.OPTIMIZED_AST) because syntax folding
 * semantics are anchored to the structure of the regular syntax tree.
 */
function indexAstFragments(
  representations: readonly Representation[],
  fragmentById: ReadonlyMap<FragmentId, Fragment>,
): ReadonlySet<FragmentId> {
  const astFragmentIds = new Set<FragmentId>();
  for (const repr of representations) {
    if (repr.stage !== Stage.AST) {
      continue;
    }
    if ("roots" in repr.content) {
      collectTreeFragmentIds(repr.content.roots, fragmentById, astFragmentIds);
    } else {
      for (const fragment of repr.fragments) {
        astFragmentIds.add(fragment.id);
      }
    }
  }
  return astFragmentIds;
}

/**
 * Flattens hierarchical AST trees into a flat set, ensuring only nodes
 * actively present in both the tree structure and fragment index are included.
 */
function collectTreeFragmentIds(
  roots: readonly TreeNode[],
  fragmentById: ReadonlyMap<FragmentId, Fragment>,
  astFragmentIds: Set<FragmentId>,
): void {
  const pending = [...roots];
  while (pending.length > 0) {
    const node = pending.pop()!;
    if (astFragmentIds.has(node.fragmentId) || !fragmentById.has(node.fragmentId)) {
      continue;
    }
    astFragmentIds.add(node.fragmentId);
    pending.push(...node.children);
  }
}
