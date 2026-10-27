import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { findIncomingTransformingRelations } from "../../domain/services/GraphNavigation";

/**
 * Expands the selection to its parent when the clicked fragment is already
 * contained in the current selection (including the selected fragment itself or its direct related fragments).
 * Otherwise, starts a new selection at the clicked fragment.
 */
export function getNextSelectedFragmentId(
  clickedFragmentId: FragmentId,
  selectedFragmentId: FragmentId | null,
  parentByFragmentId: ReadonlyMap<FragmentId, FragmentId>,
  selectedDirectFragmentIds?: ReadonlySet<FragmentId>,
  graphIndices?: GraphIndices,
): FragmentId {
  if (selectedFragmentId === null) {
    return clickedFragmentId;
  }

  // Check whether the clicked fragment or any of its ancestors is part of the current selection.
  let candidateFragmentId: FragmentId | undefined = clickedFragmentId;

  while (candidateFragmentId !== undefined) {
    const isContainedInSelection: boolean =
      candidateFragmentId === selectedFragmentId ||
      (selectedDirectFragmentIds !== undefined &&
        selectedDirectFragmentIds.has(candidateFragmentId));

    if (isContainedInSelection) {
      // Use the selection's parent or its mapped source's parent, otherwise keep the selection.
      return (
        parentByFragmentId.get(selectedFragmentId) ??
        findSourceParent(selectedFragmentId, graphIndices) ??
        selectedFragmentId
      );
    }

    candidateFragmentId = parentByFragmentId.get(candidateFragmentId);
  }

  // The clicked fragment is outside the current selection.
  return clickedFragmentId;
}

/**
 * Follows incoming transformations until each path reaches a source with a parent.
 * A single resulting parent extends the selection even when intermediate sources have no parent.
 * Different parents leave the selection unchanged because no expansion is unambiguous.
 */
function findSourceParent(
  selectedFragmentId: FragmentId,
  graphIndices: GraphIndices | undefined,
): FragmentId | undefined {
  // Without graph indices there is no transformation to follow.
  if (graphIndices === undefined) {
    return undefined;
  }

  const sourceParents: Set<FragmentId> = new Set<FragmentId>();
  const visitedFragmentIds: Set<FragmentId> = new Set<FragmentId>([selectedFragmentId]);
  const pendingFragmentIds: FragmentId[] = [selectedFragmentId];

  while (pendingFragmentIds.length > 0) {
    const targetFragmentId: FragmentId = pendingFragmentIds.pop()!;
    const sourceFragmentIds: FragmentId[] = findIncomingTransformingRelations(
      targetFragmentId,
      graphIndices,
    ).flatMap((relation) => [...relation.sources]);
    for (const sourceFragmentId of sourceFragmentIds) {
      // Shared sources and cycles must not cause repeated traversal.
      if (visitedFragmentIds.has(sourceFragmentId)) {
        continue;
      }
      visitedFragmentIds.add(sourceFragmentId);

      const sourceParentId: FragmentId | undefined =
        graphIndices.parentByFragmentId.get(sourceFragmentId);
      // The first parent on each path is the closest possible expansion.
      if (sourceParentId !== undefined) {
        sourceParents.add(sourceParentId);
        continue;
      }
      pendingFragmentIds.push(sourceFragmentId);
    }
  }

  // An ambiguous source must not select an arbitrary block.
  return sourceParents.size === 1 ? sourceParents.values().next().value : undefined;
}
