import type { FragmentId } from "../model/fragment/FragmentId";
import type { Relation } from "../model/relation/Relation";
import type { RepresentationId } from "../model/representation/RepresentationId";
import { RelationType } from "../model/relation/RelationType";
import type { GraphIndices } from "./GraphIndices";

/**
 * Finds all incoming and outgoing relations of a fragment.
 */
export function findFragmentRelations(
  fragmentId: FragmentId,
  indices: GraphIndices,
): readonly Relation[] {
  const incomingRelations: readonly Relation[] = indices.incomingRelations.get(fragmentId) ?? [];
  const outgoingRelations: readonly Relation[] = indices.outgoingRelations.get(fragmentId) ?? [];

  return [...incomingRelations, ...outgoingRelations];
}

/**
 * Finds all direct transformation relations of a fragment.
 */
export function findTransformingRelations(
  fragmentId: FragmentId,
  indices: GraphIndices,
): readonly Relation[] {
  const relations: readonly Relation[] = findFragmentRelations(fragmentId, indices);

  return relations.filter(isTransformingRelation);
}

/**
 * Finds outgoing transformation relations of a fragment.
 */
export function findOutgoingTransformingRelations(
  fragmentId: FragmentId,
  indices: GraphIndices,
): readonly Relation[] {
  const outgoingRelations: readonly Relation[] = indices.outgoingRelations.get(fragmentId) ?? [];

  return outgoingRelations.filter(isTransformingRelation);
}

/**
 * Finds incoming transformation relations of a fragment.
 */
export function findIncomingTransformingRelations(
  fragmentId: FragmentId,
  indices: GraphIndices,
): readonly Relation[] {
  const incomingRelations: readonly Relation[] = indices.incomingRelations.get(fragmentId) ?? [];

  return incomingRelations.filter(isTransformingRelation);
}

/** Returns the fragment IDs on the other side of a relation involving this fragment. */
export function getOppositeFragmentIds(
  fragmentId: FragmentId,
  relation: Relation,
): ReadonlySet<FragmentId> {
  return relation.sources.has(fragmentId) ? relation.targets : relation.sources;
}

/**
 * Finds the direct structural parent of a fragment.
 */
export function findParentFragmentId(
  fragmentId: FragmentId,
  indices: GraphIndices,
): FragmentId | undefined {
  return indices.parentByFragmentId.get(fragmentId);
}

/**
 * Finds the direct structural children of a fragment.
 */
export function findChildFragmentIds(
  fragmentId: FragmentId,
  indices: GraphIndices,
): readonly FragmentId[] {
  return indices.childrenByFragmentId.get(fragmentId) ?? [];
}

/**
 * A navigable transformation connects fragments on both sides.
 */
function isTransformingRelation(relation: Relation): boolean {
  return (
    (relation.type === RelationType.MAPS_TO || relation.type === RelationType.OPTIMIZED_TO) &&
    relation.sources.size > 0 &&
    relation.targets.size > 0
  );
}

export interface FragmentTransformationRelations {
  readonly fragmentId: FragmentId;
  readonly relations: readonly Relation[];
}

/**
 * Finds the first descendant with outgoing transformations on each containment branch.
 * Its transformations represent the branch during traversal.
 */
export function findDescendantsWithOutgoingTransformations(
  fragmentId: FragmentId,
  graphIndices: GraphIndices,
): readonly FragmentTransformationRelations[] {
  const pendingDescendantIds = [...findChildFragmentIds(fragmentId, graphIndices)];
  const descendantsWithTransformations: FragmentTransformationRelations[] = [];

  while (pendingDescendantIds.length > 0) {
    const descendantFragmentId = pendingDescendantIds.pop()!;
    const relations = findOutgoingTransformingRelations(descendantFragmentId, graphIndices);

    // The first descendant with transformations is enough to represent this branch.
    if (relations.length > 0) {
      descendantsWithTransformations.push({ fragmentId: descendantFragmentId, relations });
      continue;
    }

    pendingDescendantIds.push(...findChildFragmentIds(descendantFragmentId, graphIndices));
  }

  return descendantsWithTransformations;
}

/**
 * Finds the nearest ancestor reaching a new representation in the requested direction.
 * A fragment without a direct mapping also uses its nearest mapped ancestor as local context.
 */
export function findAncestorsForContext(
  fragmentId: FragmentId,
  graphIndices: GraphIndices,
  findAncestorRelations: (
    ancestorFragmentId: FragmentId,
    graphIndices: GraphIndices,
  ) => readonly Relation[],
  directlyRelatedRepresentationIds: ReadonlySet<RepresentationId>,
  visitedRepresentationIds: ReadonlySet<RepresentationId>,
): readonly FragmentTransformationRelations[] {
  const contextAncestors: FragmentTransformationRelations[] = [];
  const excludedRepresentationIds =
    directlyRelatedRepresentationIds.size === 0
      ? visitedRepresentationIds
      : new Set([...directlyRelatedRepresentationIds, ...visitedRepresentationIds]);
  let nextAncestorFragmentId = findParentFragmentId(fragmentId, graphIndices);
  while (nextAncestorFragmentId !== undefined) {
    const ancestorFragmentId = nextAncestorFragmentId;
    const ancestorRelations = findAncestorRelations(ancestorFragmentId, graphIndices);
    const reachesEligibleRepresentation = ancestorRelations.some((relation) =>
      reachesUnexcludedRepresentation(
        ancestorFragmentId,
        relation,
        graphIndices,
        excludedRepresentationIds,
      ),
    );

    const isNearestLocalContext =
      directlyRelatedRepresentationIds.size === 0 &&
      contextAncestors.length === 0 &&
      ancestorRelations.length > 0;

    // The nearest local context and the mapping to a new destination can come from different ancestors.
    if (isNearestLocalContext || reachesEligibleRepresentation) {
      contextAncestors.push({ fragmentId: ancestorFragmentId, relations: ancestorRelations });
    }

    // Broader ancestors are unnecessary once this direction has an additional destination.
    if (reachesEligibleRepresentation) {
      break;
    }

    nextAncestorFragmentId = findParentFragmentId(ancestorFragmentId, graphIndices);
  }

  return contextAncestors;
}

function reachesUnexcludedRepresentation(
  ancestorFragmentId: FragmentId,
  relation: Relation,
  graphIndices: GraphIndices,
  excludedRepresentationIds: ReadonlySet<RepresentationId>,
): boolean {
  for (const relatedFragmentId of getOppositeFragmentIds(ancestorFragmentId, relation)) {
    const relatedRepresentationId =
      graphIndices.representationByFragmentId.get(relatedFragmentId)!.id;

    // Relations in the same direction can reach different representations.
    if (!excludedRepresentationIds.has(relatedRepresentationId)) {
      return true;
    }
  }

  return false;
}
