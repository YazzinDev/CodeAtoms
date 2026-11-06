import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { Fragment } from "../../../domain/model/fragment/Fragment";
import type { FragmentType } from "../../../domain/model/fragment/FragmentType";
import type { TreeContent } from "../../../domain/model/representation/content/TreeContent";
import {
  projectTreeRows,
  type ProjectedTreeNode,
} from "../../../application/services/TreeRowProjectionService";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import { TreeHighlightLayer } from "../molecules/TreeHighlightLayer";
import { indexTreeSubtreeRowRanges } from "../../model/TreeHighlightRowRanges";
import { TreeRowItem } from "../molecules/TreeRowItem";
import "./TreeRepresentationViewer.css";
import {
  calculateTreeScrollTarget,
  TREE_ROW_HEIGHT_PX,
} from "../../../application/services/RepresentationScrollService";

interface TreeRepresentationViewerProps {
  readonly content: TreeContent;
  readonly selectedDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly selectedContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly fragmentById?: ReadonlyMap<FragmentId, Fragment>;
  readonly optimizationChangeHighlight?: OptimizationChangeHighlight;
  readonly isSelectionOrigin?: boolean;
  readonly onFragmentClick?: (targetFragmentId: FragmentId) => void;
  readonly onFragmentHover?: (targetFragmentId: FragmentId | null) => void;
}

/**
 * High-performance virtualized viewer for compiler syntax trees.
 * Flattens hierarchical nodes iteratively and renders only the rows visible in the viewport,
 * scaling smoothly to 10,000+ AST nodes without DOM bloat.
 */
export function TreeRepresentationViewer(props: TreeRepresentationViewerProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [focusedFragmentId, setFocusedFragmentId] = useState<FragmentId | null>(null);

  // Re-flatten tree rows only when tree topology changes, not during hover previews.
  const projectedTreeRows: readonly ProjectedTreeNode[] = useMemo(
    () => projectTreeRows(props.content.roots),
    [props.content.roots],
  );

  const subtreeRowRangesByFragmentId = useMemo(
    () => indexTreeSubtreeRowRanges(projectedTreeRows),
    [projectedTreeRows],
  );

  const rowVirtualizer = useVirtualizer({
    // count informs the virtualizer of the total items in the dataset, enabling it to compute
    // the full scroll height (count * estimateSize) and accurate scrollbar thumb proportions.
    count: projectedTreeRows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => TREE_ROW_HEIGHT_PX,
    // overscan: 10 renders 10 rows above and below the visible viewport in advance to prevent flickering during fast scrolling.
    overscan: 10,
    // initialRect ensures node/SSR tests (e.g. renderToStaticMarkup) render items without layout measurement.
    initialRect: { width: 400, height: 600 },
  });

  // Synchronize vertical and horizontal scroll to center target AST nodes when selected from other representations.
  useEffect(() => {
    const scrollContainerElement: HTMLDivElement | null = scrollContainerRef.current;
    if (scrollContainerElement === null || props.isSelectionOrigin) {
      return;
    }

    if (
      props.selectedDirectFragmentIds.size === 0 &&
      props.selectedContextualFragmentIds.size === 0
    ) {
      return;
    }

    const treeScrollTarget = calculateTreeScrollTarget(
      projectedTreeRows,
      props.selectedDirectFragmentIds,
      props.selectedContextualFragmentIds,
      {
        clientHeight: scrollContainerElement.clientHeight,
        scrollHeight: scrollContainerElement.scrollHeight,
        clientWidth: scrollContainerElement.clientWidth,
        scrollWidth: scrollContainerElement.scrollWidth,
      },
    );

    if (treeScrollTarget !== null) {
      scrollContainerElement.scrollTo({
        top: treeScrollTarget.targetScrollTop,
        left: treeScrollTarget.targetScrollLeft,
        behavior: "instant",
      });
    }
  }, [
    projectedTreeRows,
    props.selectedDirectFragmentIds,
    props.selectedContextualFragmentIds,
    props.isSelectionOrigin,
  ]);

  const handleTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    handleTreeKeyboardNavigation(
      event,
      projectedTreeRows,
      focusedFragmentId,
      setFocusedFragmentId,
      (targetIndex: number) => rowVirtualizer.scrollToIndex(targetIndex, { align: "auto" }),
      props.onFragmentClick,
    );
  };

  const virtualTreeRows = rowVirtualizer.getVirtualItems();
  const renderedTreeRowRange = {
    startRowIndex: virtualTreeRows.at(0)?.index ?? 0,
    endRowIndex: (virtualTreeRows.at(-1)?.index ?? -1) + 1,
  };

  return (
    <div
      ref={scrollContainerRef}
      className="representation-tree representation-tree-viewport"
      style={{ "--tree-row-height": `${TREE_ROW_HEIGHT_PX}px` } as CSSProperties}
      role="tree"
      tabIndex={0}
      aria-label="Abstract Syntax Tree"
      onKeyDown={handleTreeKeyDown}
    >
      <div
        className="representation-tree__virtual-container"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
          // Skipped rows reserve their height while rendered rows determine the shared content width.
          paddingTop: virtualTreeRows.at(0)?.start ?? 0,
        }}
      >
        {props.optimizationChangeHighlight && (
          <TreeHighlightLayer
            subtreeRowRangesByFragmentId={subtreeRowRangesByFragmentId}
            highlightedFragmentIds={props.optimizationChangeHighlight.changedFragmentIds}
            highlightKind="optimization-change"
            optimizationChangeClassName={props.optimizationChangeHighlight.className}
            renderedTreeRowRange={renderedTreeRowRange}
          />
        )}
        <TreeHighlightLayer
          subtreeRowRangesByFragmentId={subtreeRowRangesByFragmentId}
          highlightedFragmentIds={props.previewContextualFragmentIds}
          highlightKind="preview-contextual"
          renderedTreeRowRange={renderedTreeRowRange}
        />
        <TreeHighlightLayer
          subtreeRowRangesByFragmentId={subtreeRowRangesByFragmentId}
          highlightedFragmentIds={props.previewDirectFragmentIds}
          highlightKind="preview-direct"
          renderedTreeRowRange={renderedTreeRowRange}
        />
        <TreeHighlightLayer
          subtreeRowRangesByFragmentId={subtreeRowRangesByFragmentId}
          highlightedFragmentIds={props.selectedDirectFragmentIds}
          highlightKind="direct"
          renderedTreeRowRange={renderedTreeRowRange}
        />
        <TreeHighlightLayer
          subtreeRowRangesByFragmentId={subtreeRowRangesByFragmentId}
          highlightedFragmentIds={props.selectedContextualFragmentIds}
          highlightKind="contextual"
          renderedTreeRowRange={renderedTreeRowRange}
        />
        {virtualTreeRows.map((virtualTreeRow) => {
          // Data mapping: Retrieve the linearized AST node model for this virtual window slice.
          const projectedTreeRow: ProjectedTreeNode = projectedTreeRows[virtualTreeRow.index];

          // Semantic categorization: Lookup the AST fragment type to select the appropriate icon.
          const fragmentType: FragmentType | undefined = props.fragmentById?.get(
            projectedTreeRow.node.fragmentId,
          )?.type;

          return (
            <TreeRowItem
              key={projectedTreeRow.node.fragmentId}
              projectedTreeRow={projectedTreeRow}
              fragmentType={fragmentType}
              onFragmentClick={props.onFragmentClick}
              onFragmentHover={props.onFragmentHover}
              onFocusFragment={setFocusedFragmentId}
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * Handles keyboard interaction conforming to WAI-ARIA Tree View practices.
 */
function handleTreeKeyboardNavigation(
  event: KeyboardEvent<HTMLDivElement>,
  projectedTreeRows: readonly ProjectedTreeNode[],
  focusedFragmentId: FragmentId | null,
  setFocusedFragmentId: (targetFragmentId: FragmentId) => void,
  scrollToIndex: (targetIndex: number) => void,
  onFragmentClick?: (targetFragmentId: FragmentId) => void,
): void {
  if (projectedTreeRows.length === 0) {
    return;
  }

  const currentFocusIndex: number = projectedTreeRows.findIndex(
    (candidateRow) => candidateRow.node.fragmentId === focusedFragmentId,
  );
  const activeRowIndex: number = currentFocusIndex >= 0 ? currentFocusIndex : 0;
  const activeRow: ProjectedTreeNode = projectedTreeRows[activeRowIndex];

  switch (event.key) {
    case "ArrowDown": {
      event.preventDefault();
      const nextIndex = Math.min(activeRowIndex + 1, projectedTreeRows.length - 1);
      setFocusedFragmentId(projectedTreeRows[nextIndex].node.fragmentId);
      scrollToIndex(nextIndex);
      break;
    }
    case "ArrowUp": {
      event.preventDefault();
      const previousIndex = Math.max(activeRowIndex - 1, 0);
      setFocusedFragmentId(projectedTreeRows[previousIndex].node.fragmentId);
      scrollToIndex(previousIndex);
      break;
    }
    case "ArrowRight": {
      event.preventDefault();
      if (activeRow.hasChildren) {
        const nextChildIndex = activeRowIndex + 1;
        if (nextChildIndex < projectedTreeRows.length) {
          setFocusedFragmentId(projectedTreeRows[nextChildIndex].node.fragmentId);
          scrollToIndex(nextChildIndex);
        }
      }
      break;
    }
    case "ArrowLeft": {
      event.preventDefault();
      if (activeRow.parentFragmentId !== null) {
        const parentIndex = projectedTreeRows.findIndex(
          (candidateRow) => candidateRow.node.fragmentId === activeRow.parentFragmentId,
        );
        if (parentIndex >= 0) {
          setFocusedFragmentId(projectedTreeRows[parentIndex].node.fragmentId);
          scrollToIndex(parentIndex);
        }
      }
      break;
    }
    case "Enter":
    case " ": {
      event.preventDefault();
      event.stopPropagation();
      onFragmentClick?.(activeRow.node.fragmentId);
      break;
    }
  }
}
