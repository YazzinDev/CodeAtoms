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
  readonly hoveredFragmentId: FragmentId | null;
  readonly onFragmentClick: (
    clickedFragmentId: FragmentId,
    sourceRepresentationId?: RepresentationId | null,
  ) => void;
  readonly onFragmentHover: (fragmentId: FragmentId | null) => void;
}

/**
 * Derives the next click target (previewFragmentId) from the hovered fragment
 * and the current selection. Also manages selection, expansion and deselection.
 */
export function useFragmentSelection(graphIndices: GraphIndices): FragmentSelection {
  const [selectedFragmentId, setSelectedFragmentId] = useState<FragmentId | null>(null);
  const [originRepresentationId, setOriginRepresentationId] = useState<RepresentationId | null>(
    null,
  );
  const [hoveredFragmentId, setHoveredFragmentId] = useState<FragmentId | null>(null);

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
  const previewFragmentId: FragmentId | null = useMemo(
    () =>
      hoveredFragmentId === null
        ? null
        : getNextSelectedFragmentId(
            hoveredFragmentId,
            selectedFragmentId,
            graphIndices.parentByFragmentId,
            selectedDirectFragmentIds,
            graphIndices,
          ),
    [hoveredFragmentId, selectedFragmentId, graphIndices, selectedDirectFragmentIds],
  );

  /**
   * Passing null ends the hover. Repeated reports of the same fragment
   * preserve the existing state value.
   */
  const handleFragmentHover = useCallback((fragmentId: FragmentId | null): void => {
    setHoveredFragmentId(fragmentId);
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
    };

    document.addEventListener("click", clearFragmentSelectionOnDocumentClick);

    return () => {
      document.removeEventListener("click", clearFragmentSelectionOnDocumentClick);
    };
  }, []);

  return {
    selectedFragmentId,
    originRepresentationId,
    previewFragmentId,
    hoveredFragmentId,
    onFragmentClick: handleFragmentClick,
    onFragmentHover: handleFragmentHover,
  };
}
