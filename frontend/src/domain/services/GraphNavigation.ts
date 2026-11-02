import type { FragmentId } from "../model/fragment/FragmentId";
import type { Relation } from "../model/relation/Relation";
import type { RepresentationId } from "../model/representation/RepresentationId";
import { RelationType } from "../model/relation/RelationType";
import { TraversalDirection } from "../model/navigation/TraversalDirection";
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

/** Selects existing direct transformation lookups without a parent fallback. */
export function findDirectionalTransformingRelations(
  fragmentId: FragmentId,
  direction: TraversalDirection,
  indices: GraphIndices,
): readonly Relation[] {
  return direction === TraversalDirection.FORWARD
    ? findOutgoingTransformingRelations(fragmentId, indices)
    : findIncomingTransformingRelations(fragmentId, indices);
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

/**
 * Finds descendants with outgoing mappings. Each tree branch stops at its first mapped node
 * so that node and its children are not both used to follow the same branch.
 */
export function findDescendantsWithOutgoingMappings(
  fragmentId: FragmentId,
  indices: GraphIndices,
): readonly FragmentId[] {
  const pendingDescendants: FragmentId[] = [
    ...(indices.childrenByFragmentId.get(fragmentId) ?? []),
  ];
  const mappedDescendants: FragmentId[] = [];
  while (pendingDescendants.length > 0) {
    const descendantId = pendingDescendants.pop()!;
    // Include this mapped node and stop searching its children. Other tree branches remain to be searched.
    if (findOutgoingTransformingRelations(descendantId, indices).length > 0) {
      mappedDescendants.push(descendantId);
      continue;
    }
    pendingDescendants.push(...(indices.childrenByFragmentId.get(descendantId) ?? []));
  }
  return mappedDescendants;
}

/**
 * Finds the nearest parent that maps to a representation outside the excluded set.
 */
export function findNearestTransformingParent(
  fragmentId: FragmentId,
  indices: GraphIndices,
  direction: TraversalDirection,
  excludedRepresentationIds: ReadonlySet<RepresentationId>,
): FragmentId | undefined {
  let parentId: FragmentId | undefined = findParentFragmentId(fragmentId, indices);

  while (parentId !== undefined) {
    const transformingRelations: readonly Relation[] =
      direction === TraversalDirection.FORWARD
        ? findOutgoingTransformingRelations(parentId, indices)
        : findIncomingTransformingRelations(parentId, indices);

    // Prefer the closest parent that can add context in another representation.
    const reachesNewRepresentation = transformingRelations.some((relation) => {
      const mappedFragmentIds =
        direction === TraversalDirection.FORWARD ? relation.targets : relation.sources;
      return [...mappedFragmentIds].some((mappedFragmentId) => {
        const mappedRepresentation = indices.representationByFragmentId.get(mappedFragmentId);
        return (
          mappedRepresentation !== undefined &&
          !excludedRepresentationIds.has(mappedRepresentation.id)
        );
      });
    });
    if (reachesNewRepresentation) {
      return parentId;
    }

    parentId = findParentFragmentId(parentId, indices);
  }

  return undefined;
}
