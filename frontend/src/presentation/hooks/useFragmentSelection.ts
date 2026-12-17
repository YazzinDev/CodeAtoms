import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { rememberTabOrigin } from "../interaction/tabFocus";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";
import type { GraphIndices } from "../../domain/services/GraphIndices";
import type { OptimizationChangeHighlight } from "../model/OptimizationChangeHighlight";
import { getNextSelectedFragmentId } from "../../application/services/FragmentSelectionService";
import { useFragmentHighlights, type FragmentHighlights } from "./useFragmentHighlights";
import { resolveRelatedFragments } from "./useRelatedFragmentIds";

export interface FragmentSelectionHandlers {
  readonly onFragmentClick: (
    clickedFragmentId: FragmentId,
    sourceRepresentationId?: RepresentationId | null,
    optimizationChange?: OptimizationChangeHighlight,
  ) => void;
  readonly onFragmentHover: (fragmentId: FragmentId | null) => void;
  readonly onFragmentKeyboardPreview: (fragmentId: FragmentId | null) => void;
}

export interface FragmentSelection extends FragmentSelectionHandlers {
  readonly selectedFragmentId: FragmentId | null;
  readonly highlights: FragmentHighlights;
  readonly originChange?: OptimizationChangeHighlight;
  readonly resetView: () => void;
}

/** Coordinates selection, expansion and preview for a single graph. */
export function useFragmentSelection(graphIndices: GraphIndices): FragmentSelection {
  const [selectedFragmentId, setSelectedFragmentId] = useState<FragmentId | null>(null);
  const [origin, setOrigin] = useState<{
    representationId?: RepresentationId | null;
    optimizationChange?: OptimizationChangeHighlight;
  } | null>(null);
  const [hoveredFragmentId, setHoveredFragmentId] = useState<FragmentId | null>(null);
  const [keyboardPreviewFragmentId, setKeyboardPreviewFragmentId] = useState<FragmentId | null>(
    null,
  );

  const highlights = useFragmentHighlights(
    graphIndices,
    selectedFragmentId,
    origin?.representationId ?? null,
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
  const handleFragmentClick = useCallback<FragmentSelectionHandlers["onFragmentClick"]>(
    (clickedFragmentId, representationId, optimizationChange) => {
      setOrigin({ representationId, optimizationChange });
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

  // Another panel may show the same representation and needs to scroll to the selection.
  // Change labels belong to the originating step, while the selection persists across steps.
  const resetView = useCallback(() => {
    setOrigin(null);
    setHoveredFragmentId(null);
    setKeyboardPreviewFragmentId(null);
  }, []);

  // Fragment IDs belong to one trace only.
  const [previousGraphIndices, setPreviousGraphIndices] = useState<GraphIndices>(graphIndices);
  if (graphIndices !== previousGraphIndices) {
    setPreviousGraphIndices(graphIndices);
    setSelectedFragmentId(null);
    resetView();
  }

  const captureTabOrigin = useEffectEvent((event: KeyboardEvent) => {
    if (keyboardPreviewFragmentId !== null) {
      rememberTabOrigin(event, resolveRelatedFragments(graphIndices, keyboardPreviewFragmentId));
    }
  });

  useEffect(() => {
    function clearSelectionOutsideDialog(): void {
      // Clicks and Escape belong to the open dialog while it covers the explorer.
      if (document.querySelector("dialog[open]")) {
        return;
      }
      setSelectedFragmentId(null);
      resetView();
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

    // Fragment and navigation controls stop clicks before they reach the document.
    document.addEventListener("click", clearSelectionOutsideDialog);
    document.addEventListener("keydown", handleNavigation);

    return () => {
      document.removeEventListener("click", clearSelectionOutsideDialog);
      document.removeEventListener("keydown", handleNavigation);
    };
  }, [resetView]);

  return {
    selectedFragmentId,
    originChange: origin?.optimizationChange,
    highlights,
    resetView,
    onFragmentClick: handleFragmentClick,
    onFragmentHover: handleFragmentHover,
    onFragmentKeyboardPreview: handleFragmentKeyboardPreview,
  };
}
