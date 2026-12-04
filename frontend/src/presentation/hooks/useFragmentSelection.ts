import { useCallback, useEffect, useMemo, useState } from "react";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { getNextSelectedFragmentId } from "../../application/services/FragmentSelectionService";
import { resolveRelatedFragments } from "./useRelatedFragmentIds";

export interface FragmentSelection {
  readonly selectedFragmentId: FragmentId | null;
  readonly originRepresentationId: RepresentationId | null;
  readonly previewFragmentId: FragmentId | null;
  /** The current keyboard target before resolving selection expansion. */
  readonly keyboardPreviewFragmentId: FragmentId | null;
  readonly hoveredFragmentId: FragmentId | null;
  readonly onFragmentClick: (
    clickedFragmentId: FragmentId,
    sourceRepresentationId?: RepresentationId | null,
  ) => void;
  readonly onFragmentHover: (fragmentId: FragmentId | null) => void;
  readonly onFragmentKeyboardPreview: (fragmentId: FragmentId | null) => void;
}

/**
 * Derives the next click target (previewFragmentId) from the previewed fragment
 * and the current selection. Also manages selection, expansion and deselection.
 */
export function useFragmentSelection(
  graphIndices: GraphIndices,
  isViewVisible = true,
): FragmentSelection {
  const [selectedFragmentId, setSelectedFragmentId] = useState<FragmentId | null>(null);
  const [originRepresentationId, setOriginRepresentationId] = useState<RepresentationId | null>(
    null,
  );
  const [hoveredFragmentId, setHoveredFragmentId] = useState<FragmentId | null>(null);
  const [keyboardPreviewFragmentId, setKeyboardPreviewFragmentId] = useState<FragmentId | null>(
    null,
  );

  const selectedDirectFragmentIds: ReadonlySet<FragmentId> = useMemo(() => {
    if (selectedFragmentId === null) {
      return new Set<FragmentId>();
    }
    const related = resolveRelatedFragments(graphIndices, selectedFragmentId);
    return related.directFragmentIds;
  }, [selectedFragmentId, graphIndices]);

  /**
   * Uses the click target as the preview and recalculates it after selection
   * changes, even when the pointer remains over the same fragment.
   */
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

  /**
   * Passing null ends the hover. Repeated reports of the same fragment
   * preserve the existing state value.
   */
  const handleFragmentHover = useCallback((fragmentId: FragmentId | null): void => {
    setHoveredFragmentId(fragmentId);
    // Scrolling can report null to clear the mouse hover while keyboard navigation is still active.
    // Only a hovered fragment replaces the keyboard preview.
    if (fragmentId !== null) {
      setKeyboardPreviewFragmentId(null);
    }
  }, []);

  const handleFragmentKeyboardPreview = useCallback((fragmentId: FragmentId | null): void => {
    setKeyboardPreviewFragmentId(fragmentId);
  }, []);

  /**
   * Keeps the click callback stable so CodeMirror does not unnecessarily
   * rebuild its interaction extension and fragment range index.
   */
  const handleFragmentClick = useCallback(
    (clickedFragmentId: FragmentId, sourceRepresentationId?: RepresentationId | null): void => {
      setOriginRepresentationId(sourceRepresentationId ?? null);
      setSelectedFragmentId((previousSelectedFragmentId: FragmentId | null) => {
        if (previousSelectedFragmentId === null) {
          return clickedFragmentId;
        }

        const related = resolveRelatedFragments(graphIndices, previousSelectedFragmentId);

        return getNextSelectedFragmentId(
          clickedFragmentId,
          previousSelectedFragmentId,
          graphIndices.parentByFragmentId,
          related.directFragmentIds,
          graphIndices,
        );
      });
    },
    [graphIndices],
  );

  // Reset selection and hover states whenever the underlying graph changes.
  const [previousGraphIndices, setPreviousGraphIndices] = useState<GraphIndices>(graphIndices);
  if (graphIndices !== previousGraphIndices) {
    setPreviousGraphIndices(graphIndices);
    setSelectedFragmentId(null);
    setOriginRepresentationId(null);
    setHoveredFragmentId(null);
    setKeyboardPreviewFragmentId(null);
  }

  /**
   * Clears the selection when a click reaches the document.
   * Valid fragment clicks stop event propagation before reaching this.
   */
  useEffect(() => {
    const clearFragmentSelectionOnDocumentClick = (): void => {
      setSelectedFragmentId(null);
      setOriginRepresentationId(null);
      setHoveredFragmentId(null);
      setKeyboardPreviewFragmentId(null);
    };

    // Hidden comparisons start with a fresh selection when they are shown again.
    if (!isViewVisible) {
      clearFragmentSelectionOnDocumentClick();
      return;
    }
    document.addEventListener("click", clearFragmentSelectionOnDocumentClick);

    return () => {
      document.removeEventListener("click", clearFragmentSelectionOnDocumentClick);
    };
  }, [isViewVisible]);

  return {
    selectedFragmentId,
    originRepresentationId,
    previewFragmentId,
    keyboardPreviewFragmentId,
    hoveredFragmentId: previewSourceFragmentId,
    onFragmentClick: handleFragmentClick,
    onFragmentHover: handleFragmentHover,
    onFragmentKeyboardPreview: handleFragmentKeyboardPreview,
  };
}
