import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { rememberTabOrigin } from "../interaction/tabFocus";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import { getNextSelectedFragmentId } from "../../application/services/FragmentSelectionService";
import { useFragmentHighlights, type FragmentHighlights } from "./useFragmentHighlights";
import { resolveRelatedFragments } from "./useRelatedFragmentIds";

export interface FragmentSelection {
  readonly selectedFragmentId: FragmentId | null;
  readonly highlights: FragmentHighlights;
  readonly onFragmentClick: (
    clickedFragmentId: FragmentId,
    sourceRepresentationId?: RepresentationId | null,
  ) => void;
  readonly onFragmentHover: (fragmentId: FragmentId | null) => void;
  readonly onFragmentKeyboardPreview: (fragmentId: FragmentId | null) => void;
}

/** Coordinates selection, expansion and preview for a single graph. */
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

  const highlights = useFragmentHighlights(
    graphIndices,
    selectedFragmentId,
    originRepresentationId,
    hoveredFragmentId,
    keyboardPreviewFragmentId,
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
    // Leaving keyboard navigation must not restore a stale pointer preview.
    if (fragmentId !== null) {
      setHoveredFragmentId(null);
    }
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

  const captureTabOrigin = useEffectEvent((event: KeyboardEvent) => {
    if (keyboardPreviewFragmentId !== null) {
      rememberTabOrigin(event, resolveRelatedFragments(graphIndices, keyboardPreviewFragmentId));
    }
  });

  useEffect(() => {
    function clearFragmentSelection(): void {
      setSelectedFragmentId(null);
      setOriginRepresentationId(null);
      setHoveredFragmentId(null);
      setKeyboardPreviewFragmentId(null);
    }

    function clearSelectionOutsideDialog(): void {
      // Clicks and Escape belong to the open dialog while it covers the explorer.
      if (document.querySelector("dialog[open]")) {
        return;
      }
      clearFragmentSelection();
    }

    function handleNavigation(keyboardEvent: KeyboardEvent): void {
      if (keyboardEvent.key === "Tab" && !keyboardEvent.defaultPrevented) {
        captureTabOrigin(keyboardEvent);
        return;
      }
      // Menus and editors can handle Escape before it reaches the document.
      if (
        keyboardEvent.key !== "Escape" ||
        keyboardEvent.defaultPrevented ||
        keyboardEvent.isComposing ||
        keyboardEvent.repeat ||
        keyboardEvent.altKey ||
        keyboardEvent.ctrlKey ||
        keyboardEvent.metaKey ||
        keyboardEvent.shiftKey
      ) {
        return;
      }
      clearSelectionOutsideDialog();
    }

    // Hidden comparisons start with a fresh selection when they are shown again.
    if (!isViewVisible) {
      clearFragmentSelection();
      return;
    }
    // Clicks on fragments stop propagation before reaching the document.
    document.addEventListener("click", clearSelectionOutsideDialog);
    document.addEventListener("keydown", handleNavigation);

    return () => {
      document.removeEventListener("click", clearSelectionOutsideDialog);
      document.removeEventListener("keydown", handleNavigation);
    };
  }, [isViewVisible]);

  return {
    selectedFragmentId,
    highlights,
    onFragmentClick: handleFragmentClick,
    onFragmentHover: handleFragmentHover,
    onFragmentKeyboardPreview: handleFragmentKeyboardPreview,
  };
}
