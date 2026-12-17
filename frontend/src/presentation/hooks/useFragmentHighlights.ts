import { useMemo } from "react";
import { getNextSelectedFragmentId } from "../../application/services/FragmentSelectionService";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { useRelatedFragments, type RelatedFragments } from "./useRelatedFragmentIds";

export interface FragmentHighlights {
  readonly selected: RelatedFragments;
  readonly preview: RelatedFragments;
  readonly previewFragmentId: FragmentId | null;
  readonly hoveredFragmentId: FragmentId | null;
  readonly originRepresentationId: RepresentationId | null;
  /** Only the representation containing the keyboard target enters fragment navigation. */
  readonly keyboardTargetFor: (representationId: RepresentationId) => FragmentId | null;
}

/** Recomputes the preview after a click even when the pointer stays on the same fragment. */
export function useFragmentHighlights(
  graphIndices: GraphIndices,
  selectedFragmentId: FragmentId | null,
  originRepresentationId: RepresentationId | null,
  hoveredFragmentId: FragmentId | null,
  keyboardPreviewFragmentId: FragmentId | null,
): FragmentHighlights {
  const selected = useRelatedFragments(graphIndices, selectedFragmentId);
  const selectedDirectFragmentIds = selected.directFragmentIds;
  const previewSourceFragmentId = keyboardPreviewFragmentId ?? hoveredFragmentId;
  const previewFragmentId: FragmentId | null = useMemo(
    () =>
      previewSourceFragmentId === null
        ? null
        : getNextSelectedFragmentId(
            previewSourceFragmentId,
            selectedFragmentId,
            graphIndices.parentByFragmentId,
            selectedDirectFragmentIds,
            graphIndices,
          ),
    [previewSourceFragmentId, selectedFragmentId, graphIndices, selectedDirectFragmentIds],
  );

  const preview = useRelatedFragments(graphIndices, previewFragmentId);

  return useMemo(
    () => ({
      selected,
      preview,
      previewFragmentId,
      originRepresentationId,
      hoveredFragmentId: previewSourceFragmentId,
      keyboardTargetFor(representationId: RepresentationId) {
        if (keyboardPreviewFragmentId === null) {
          return null;
        }
        const owner = graphIndices.representationByFragmentId.get(keyboardPreviewFragmentId);
        return owner?.id === representationId ? keyboardPreviewFragmentId : null;
      },
    }),
    [
      selected,
      preview,
      previewFragmentId,
      originRepresentationId,
      previewSourceFragmentId,
      keyboardPreviewFragmentId,
      graphIndices,
    ],
  );
}
