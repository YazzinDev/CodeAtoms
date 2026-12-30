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

/** Selects all opposite endpoints in representations still eligible for this search direction. */
export function findTransformationTargets(
  fragmentId: FragmentId,
  graphIndices: GraphIndices,
  findRelations: (fragmentId: FragmentId, graphIndices: GraphIndices) => readonly Relation[],
  excludedRepresentationIds: ReadonlySet<RepresentationId>,
) {
  const targetFragmentIds = new Set<FragmentId>();
  const targetRepresentationIds = new Set<RepresentationId>();
  const relations = findRelations(fragmentId, graphIndices);
  for (const targetId of oppositeEndpoints(fragmentId, relations)) {
    const representationId = graphIndices.representationByFragmentId.get(targetId)!.id;
    // Judge every endpoint against the exclusions from before this fragment.
    if (!excludedRepresentationIds.has(representationId)) {
      targetFragmentIds.add(targetId);
      targetRepresentationIds.add(representationId);
    }
  }
  return { targetFragmentIds, targetRepresentationIds };
}

/** Visits the opposite side of each relation without allocating a combined array. */
function* oppositeEndpoints(
  fragmentId: FragmentId,
  relations: readonly Relation[],
): Iterable<FragmentId> {
  for (const relation of relations) {
    yield* getOppositeFragmentIds(fragmentId, relation);
  }
}
