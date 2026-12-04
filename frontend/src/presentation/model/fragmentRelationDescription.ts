import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { RelatedFragments } from "../hooks/useRelatedFragmentIds";

/** Uses the closest marked fragment in the containment hierarchy. */
export function describeFragmentRelation(
  fragmentId: FragmentId,
  relations: RelatedFragments,
  parentByFragmentId: ReadonlyMap<FragmentId, FragmentId>,
): string {
  let candidateFragmentId: FragmentId | undefined = fragmentId;
  // A fragment's own match takes priority over matches on its ancestors.
  while (candidateFragmentId !== undefined) {
    if (relations.directFragmentIds.has(candidateFragmentId)) {
      return "Direct match";
    }
    if (relations.contextualFragmentIds.has(candidateFragmentId)) {
      return "Related context";
    }
    candidateFragmentId = parentByFragmentId.get(candidateFragmentId);
  }
  return "No match";
}
