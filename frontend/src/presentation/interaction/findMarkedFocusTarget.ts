import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { FragmentRelationStates } from "../model/fragmentRelationDescription";

/** Finds the marked text range or tree row to focus when entering a representation. */
export function findMarkedFocusTarget<FragmentTarget>(
  targetsInDocumentOrder: readonly FragmentTarget[],
  focusedTarget: FragmentTarget | undefined,
  selectedFragments: Pick<
    FragmentRelationStates,
    "selectedDirectFragmentIds" | "selectedContextualFragmentIds"
  >,
  fragmentIdOf: (fragmentTarget: FragmentTarget) => FragmentId,
): FragmentTarget | undefined {
  // Direct matches take priority over surrounding context.
  for (const markedFragmentIds of [
    selectedFragments.selectedDirectFragmentIds,
    selectedFragments.selectedContextualFragmentIds,
  ]) {
    if (markedFragmentIds.size === 0) {
      continue;
    }
    // Keep the exact row or text occurrence when it still matches.
    if (focusedTarget !== undefined && markedFragmentIds.has(fragmentIdOf(focusedTarget))) {
      return focusedTarget;
    }
    const firstMarkedTarget = targetsInDocumentOrder.find((fragmentTarget) =>
      markedFragmentIds.has(fragmentIdOf(fragmentTarget)),
    );
    if (firstMarkedTarget !== undefined) {
      return firstMarkedTarget;
    }
  }
  return undefined;
}
