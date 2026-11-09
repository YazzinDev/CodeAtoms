import { useMemo } from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import type { RelatedFragments } from "../../hooks/useRelatedFragmentIds";
import { describeSelectedFragment } from "../../model/fragmentRelationDescription";

interface FragmentSelectionStatusProps {
  readonly selectedFragmentId: FragmentId | null;
  readonly relatedFragments: RelatedFragments;
  readonly graphIndices: GraphIndices;
}

/** Announces a confirmed selection and its related fragments. */
export function FragmentSelectionStatus({
  selectedFragmentId,
  relatedFragments,
  graphIndices,
}: FragmentSelectionStatusProps) {
  const selectedDescription = useMemo(
    () =>
      selectedFragmentId === null ? "" : describeSelectedFragment(selectedFragmentId, graphIndices),
    [selectedFragmentId, graphIndices],
  );
  const directCount =
    selectedFragmentId === null
      ? 0
      : relatedFragments.directFragmentIds.size -
        Number(relatedFragments.directFragmentIds.has(selectedFragmentId));
  const contextualCount = relatedFragments.contextualFragmentIds.size;
  const message =
    selectedFragmentId === null
      ? ""
      : `${selectedDescription} selected. ${directCount} directly related ${directCount === 1 ? "fragment" : "fragments"}. ${contextualCount} contextually related ${contextualCount === 1 ? "fragment" : "fragments"}.`;
  return (
    <div className="ui-accessible-text" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}
