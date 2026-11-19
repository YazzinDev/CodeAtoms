import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, KeyboardEvent } from "react";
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
import { describeFragmentRelations } from "../../model/fragmentRelationDescription";
import { TreeRowItem } from "../molecules/TreeRowItem";
import { installKeyboardViewportScrolling } from "../../interaction/keyboardViewportScrolling";
import { findMarkedFocusTarget } from "../../interaction/findMarkedFocusTarget";
import "./TreeRepresentationViewer.css";
import {
  calculateTreeScrollTarget,
  TREE_ROW_HEIGHT_PX,
} from "../../../application/services/RepresentationScrollService";

interface TreeRepresentationViewerProps {
  readonly sourceFileFragments?: ReadonlySet<FragmentId>;
  readonly title?: string;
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
  readonly onFragmentKeyboardPreview: (targetFragmentId: FragmentId | null) => void;
}

/**
 * High-performance virtualized viewer for compiler syntax trees.
 * Flattens hierarchical nodes iteratively and renders only the rows visible in the viewport,
 * scaling smoothly to 10,000+ AST nodes without DOM bloat.
 */
export function TreeRepresentationViewer(props: TreeRepresentationViewerProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const revealFocusedRow = useRef(false);
  const [focusedFragmentId, setFocusedFragmentId] = useState<FragmentId | null>(null);
  const treeId = useId();
  const hintId = `${treeId}-hint`;

  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (scrollContainer === null) {
      return;
    }
    return installKeyboardViewportScrolling(scrollContainer, scrollContainer);
  }, []);

  // Re-flatten tree rows only when tree topology changes, not during hover previews.
  const projectedTreeRows: readonly ProjectedTreeNode[] = useMemo(
    () => projectTreeRows(props.content.roots),
    [props.content.roots],
  );

  const subtreeRowRangesByFragmentId = useMemo(
    () => indexTreeSubtreeRowRanges(projectedTreeRows),
    [projectedTreeRows],
  );
  const focusedRowIndex = projectedTreeRows.findIndex(
    (treeRow) => treeRow.node.fragmentId === focusedFragmentId,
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

  const focusTreeRow = (targetRowIndex: number): void => {
    const targetFragmentId = projectedTreeRows[targetRowIndex].node.fragmentId;
    setFocusedFragmentId(targetFragmentId);
    props.onFragmentKeyboardPreview(targetFragmentId);
    rowVirtualizer.scrollToIndex(targetRowIndex, { align: "auto" });
    // Offscreen rows receive their label after the virtualizer renders them.
    revealFocusedRow.current = !revealTreeLabel(
      scrollContainerRef.current,
      `${treeId}-row-${targetRowIndex}`,
    );
  };

  const handleTreeFocus = (event: FocusEvent<HTMLDivElement>): void => {
    // Pointer clicks set the row from the clicked label.
    if (!event.currentTarget.matches(":focus-visible") || projectedTreeRows.length === 0) {
      return;
    }
    const markedRow = findMarkedFocusTarget(
      projectedTreeRows,
      projectedTreeRows[focusedRowIndex],
      props,
      (treeRow) => treeRow.node.fragmentId,
    );
    // Without a marked row, resume at the last node or the tree root.
    if (markedRow === undefined) {
      focusTreeRow(Math.max(focusedRowIndex, 0));
      return;
    }
    const markedRowIndex = projectedTreeRows.indexOf(markedRow);
    // In depth-first order, the first child is the row immediately after its parent.
    focusTreeRow(markedRow.node.children.length > 1 ? markedRowIndex + 1 : markedRowIndex);
  };

  const handleTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    handleTreeKeyboardNavigation(
      event,
      projectedTreeRows,
      focusedRowIndex,
      focusTreeRow,
      props.onFragmentClick,
    );
  };

  const virtualTreeRows = rowVirtualizer.getVirtualItems();
  useLayoutEffect(() => {
    if (revealFocusedRow.current) {
      revealFocusedRow.current = !revealTreeLabel(
        scrollContainerRef.current,
        `${treeId}-row-${focusedRowIndex}`,
      );
    }
  }, [focusedRowIndex, treeId, virtualTreeRows]);
  const renderedTreeRowRange = {
    startRowIndex: virtualTreeRows.at(0)?.index ?? 0,
    endRowIndex: (virtualTreeRows.at(-1)?.index ?? -1) + 1,
  };

  return (
    <div className="representation-tree-wrapper">
      <div
        ref={scrollContainerRef}
        className="representation-tree representation-tree-viewport"
        style={{ "--tree-row-height": `${TREE_ROW_HEIGHT_PX}px` } as CSSProperties}
        role="listbox"
        aria-multiselectable="true"
        tabIndex={0}
        aria-label={props.title ?? "Abstract Syntax Tree"}
        aria-describedby={hintId}
        aria-activedescendant={
          virtualTreeRows.some((treeRow) => treeRow.index === focusedRowIndex)
            ? `${treeId}-row-${focusedRowIndex}`
            : undefined
        }
        onFocus={handleTreeFocus}
        onBlur={() => props.onFragmentKeyboardPreview(null)}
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
            const projectedTreeRow: ProjectedTreeNode = projectedTreeRows[virtualTreeRow.index];

            const fragmentType: FragmentType | undefined = props.fragmentById?.get(
              projectedTreeRow.node.fragmentId,
            )?.type;

            return (
              <TreeRowItem
                key={projectedTreeRow.node.fragmentId}
                isOtherSourceFile={
                  props.sourceFileFragments !== undefined &&
                  !props.sourceFileFragments.has(projectedTreeRow.node.fragmentId)
                }
                projectedTreeRow={projectedTreeRow}
                rowId={`${treeId}-row-${virtualTreeRow.index}`}
                isFocused={projectedTreeRow.node.fragmentId === focusedFragmentId}
                isSelected={props.selectedDirectFragmentIds.has(projectedTreeRow.node.fragmentId)}
                positionInSet={virtualTreeRow.index + 1}
                setSize={projectedTreeRows.length}
                relationDescription={describeFragmentRelations(
                  projectedTreeRow.node.fragmentId,
                  props,
                  true,
                )}
                fragmentType={fragmentType}
                onFragmentClick={props.onFragmentClick}
                onFragmentHover={props.onFragmentHover}
                onFocusFragment={setFocusedFragmentId}
              />
            );
          })}
        </div>
      </div>
      <div id={hintId} className="ui-accessible-text">
        Up and down: nodes. Space: select. Page Up and Page Down: scroll vertically. Alt and Page Up
        or Page Down: scroll horizontally.
      </div>
    </div>
  );
}

/** Scrolls a rendered label into horizontal view and reports whether the row is ready. */
function revealTreeLabel(scrollContainer: HTMLDivElement | null, treeRowId: string): boolean {
  const targetLabel = document
    .getElementById(treeRowId)
    ?.querySelector<HTMLElement>(".representation-tree__label");
  if (scrollContainer === null || !targetLabel) {
    return false;
  }
  const viewportBounds = scrollContainer.getBoundingClientRect();
  const labelBounds = targetLabel.getBoundingClientRect();
  // Scroll just far enough to reveal the label at the edge it crosses.
  if (labelBounds.left < viewportBounds.left) {
    scrollContainer.scrollLeft -= viewportBounds.left - labelBounds.left;
  } else if (labelBounds.right > viewportBounds.right) {
    scrollContainer.scrollLeft += labelBounds.right - viewportBounds.right;
  }
  return true;
}

/**
 * Moves through tree nodes without changing the confirmed selection.
 */
function handleTreeKeyboardNavigation(
  event: KeyboardEvent<HTMLDivElement>,
  projectedTreeRows: readonly ProjectedTreeNode[],
  focusedRowIndex: number,
  focusTreeRow: (targetRowIndex: number) => void,
  onFragmentClick?: (targetFragmentId: FragmentId) => void,
): void {
  // Space selects a row and must not scroll, even when the tree has no rows.
  if (event.key === " ") {
    event.preventDefault();
  }
  if (projectedTreeRows.length === 0) {
    return;
  }

  const activeRowIndex: number = Math.max(focusedRowIndex, 0);
  const activeRow: ProjectedTreeNode = projectedTreeRows[activeRowIndex];

  switch (event.key) {
    case "ArrowDown": {
      event.preventDefault();
      const nextIndex = Math.min(activeRowIndex + 1, projectedTreeRows.length - 1);
      focusTreeRow(nextIndex);
      break;
    }
    case "ArrowUp": {
      event.preventDefault();
      const previousIndex = Math.max(activeRowIndex - 1, 0);
      focusTreeRow(previousIndex);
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
