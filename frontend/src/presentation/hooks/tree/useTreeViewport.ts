import { useContext, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { TreeNode } from "../../../domain/model/representation/content/TreeNode";
import {
  projectTreeRows,
  type ProjectedTreeNode,
} from "../../../application/services/TreeRowProjectionService";
import {
  calculateTreeScrollTarget,
  TREE_ROW_HEIGHT_PX,
} from "../../../application/services/RepresentationScrollService";
import { installKeyboardViewportScrolling } from "../../interaction/keyboardViewportScrolling";
import { indexTreeSubtreeRowRanges } from "../../model/TreeHighlightRowRanges";
import { ExplorerSettingsContext } from "../useExplorerSettings";
import type { RelatedFragments } from "../useRelatedFragmentIds";
import { useTreeHighlightLayout } from "../useTreeHighlightLayout";

export type TreeViewport = ReturnType<typeof useTreeViewport>;

/** Shares row positions and measurements between navigation, highlights and visible tree rows. */
export function useTreeViewport(
  root: TreeNode,
  selected: RelatedFragments,
  isSelectionOrigin: boolean,
) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { autoScroll, fontSizePercent } = useContext(ExplorerSettingsContext);
  const rowHeight = Math.round((TREE_ROW_HEIGHT_PX * fontSizePercent) / 100);
  const measureTreeRow = useTreeHighlightLayout(scrollContainerRef);

  // The tree topology is stable across selections and hover previews.
  const projectedTreeRows = useMemo(() => projectTreeRows(root), [root]);
  const subtreeRanges = useMemo(
    () => indexTreeSubtreeRowRanges(projectedTreeRows),
    [projectedTreeRows],
  );

  useEffect(() => {
    const viewport = scrollContainerRef.current;
    if (viewport) {
      return installKeyboardViewportScrolling(viewport, viewport);
    }
  }, []);

  const rowVirtualizer = useVirtualizer({
    count: projectedTreeRows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => rowHeight,
    // Render ten extra rows at each edge to avoid flicker during fast scrolling.
    overscan: 10,
    // Static rendering needs an initial viewport before the browser measures the container.
    initialRect: { width: 400, height: 600 },
  });

  // Invalidate virtual row offsets when the selected font size changes.
  useLayoutEffect(() => {
    rowVirtualizer.measure();
  }, [rowVirtualizer, rowHeight]);

  useTreeSelectionScroll(
    scrollContainerRef,
    projectedTreeRows,
    selected,
    rowHeight,
    autoScroll && !isSelectionOrigin,
  );

  return {
    scrollContainerRef,
    projectedTreeRows,
    subtreeRanges,
    rowHeight,
    measureTreeRow,
    virtualTreeRows: rowVirtualizer.getVirtualItems(),
    totalHeight: rowVirtualizer.getTotalSize(),
    scrollToRow: (index: number) => rowVirtualizer.scrollToIndex(index, { align: "auto" }),
  };
}

/** Centers matches selected in another representation while preserving the originating view. */
function useTreeSelectionScroll(
  scrollContainerRef: RefObject<HTMLDivElement | null>,
  projectedTreeRows: readonly ProjectedTreeNode[],
  selected: RelatedFragments,
  rowHeight: number,
  enabled: boolean,
): void {
  const { directFragmentIds, contextualFragmentIds } = selected;
  useEffect(() => {
    const viewport = scrollContainerRef.current;
    // An empty selection leaves the viewport at the user's current position.
    if (
      !enabled ||
      !viewport ||
      (directFragmentIds.size === 0 && contextualFragmentIds.size === 0)
    ) {
      return;
    }

    const target = calculateTreeScrollTarget(
      projectedTreeRows,
      directFragmentIds,
      contextualFragmentIds,
      {
        rowHeight,
        clientHeight: viewport.clientHeight,
        scrollHeight: viewport.scrollHeight,
        clientWidth: viewport.clientWidth,
        scrollWidth: viewport.scrollWidth,
      },
    );

    // Some views have no rows related to the current selection.
    if (target) {
      viewport.scrollTo({
        top: target.targetScrollTop,
        left: target.targetScrollLeft,
        behavior: "instant",
      });
    }
  }, [
    scrollContainerRef,
    enabled,
    rowHeight,
    projectedTreeRows,
    directFragmentIds,
    contextualFragmentIds,
  ]);
}
