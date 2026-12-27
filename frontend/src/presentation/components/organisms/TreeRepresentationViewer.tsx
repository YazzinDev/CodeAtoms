import {
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { ExplorerSettingsContext } from "../../hooks/useExplorerSettings";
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
import {
  collectTreeHighlightRowRanges,
  type TreeRowRange,
  indexTreeSubtreeRowRanges,
} from "../../model/TreeHighlightRowRanges";
import type { RelatedFragments } from "../../hooks/useRelatedFragmentIds";
import { useTreeHighlightLayout } from "../../hooks/useTreeHighlightLayout";
import { describeFragmentAnnouncement } from "../../model/fragmentRelationDescription";
import { describeTreeFragment } from "../../model/fragmentSpeechLabels";
import { TreeRowItem } from "../molecules/TreeRowItem";
import { installKeyboardViewportScrolling } from "../../interaction/keyboardViewportScrolling";
import { installTabFocus } from "../../interaction/tabFocus";
import { findMarkedFocusTarget } from "../../interaction/findMarkedFocusTarget";
import "./TreeRepresentationViewer.css";
import {
  calculateTreeScrollTarget,
  TREE_ROW_HEIGHT_PX,
} from "../../../application/services/RepresentationScrollService";

interface TreeRepresentationViewerProps {
  readonly sourceFileFragments?: ReadonlySet<FragmentId>;
  readonly title?: string;
  readonly navigationHint?: string;
  readonly canDelete?: boolean;
  readonly content: TreeContent;
  readonly parentByFragmentId: ReadonlyMap<FragmentId, FragmentId>;
  readonly selectedRelatedFragments: RelatedFragments;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly keyboardPreviewFragmentId: FragmentId | null;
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
  const {
    directFragmentIds: selectedDirectFragmentIds,
    contextualFragmentIds: selectedContextualFragmentIds,
  } = props.selectedRelatedFragments;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const revealFocusedRow = useRef(false);
  const [isPointerFocused, setIsPointerFocused] = useState(false);
  const [focusedFragmentId, setFocusedFragmentId] = useState<FragmentId | null>(null);
  const [navigationAnnouncement, setNavigationAnnouncement] = useState<{
    readonly fragmentId: FragmentId | null;
    readonly text: string;
  } | null>(null);
  const treeId = useId();

  useEffect(() => {
    const scrollContainer = scrollContainerRef.current;
    if (scrollContainer === null) {
      return;
    }
    return installKeyboardViewportScrolling(scrollContainer, scrollContainer);
  }, []);

  // Re-flatten tree rows only when tree topology changes, not during hover previews.
  const projectedTreeRows: readonly ProjectedTreeNode[] = useMemo(
    () => projectTreeRows(props.content.root),
    [props.content.root],
  );

  const subtreeRowRangesByFragmentId = useMemo(
    () => indexTreeSubtreeRowRanges(projectedTreeRows),
    [projectedTreeRows],
  );
  const { autoScroll, fontSizePercent } = useContext(ExplorerSettingsContext);
  const rowHeight = Math.round((TREE_ROW_HEIGHT_PX * fontSizePercent) / 100);
  const measureTreeRow = useTreeHighlightLayout(scrollContainerRef);
  const focusedRowIndex = projectedTreeRows.findIndex(
    (treeRow) => treeRow.node.fragmentId === focusedFragmentId,
  );
  const navigationFragmentIds = useMemo(
    () =>
      new Set(props.keyboardPreviewFragmentId === null ? [] : [props.keyboardPreviewFragmentId]),
    [props.keyboardPreviewFragmentId],
  );

  const rowVirtualizer = useVirtualizer({
    // count informs the virtualizer of the total items in the dataset, enabling it to compute
    // the full scroll height (count * estimateSize) and accurate scrollbar thumb proportions.
    count: projectedTreeRows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => rowHeight,
    // overscan: 10 renders 10 rows above and below the visible viewport in advance to prevent flickering during fast scrolling.
    overscan: 10,
    // initialRect ensures node/SSR tests (e.g. renderToStaticMarkup) render items without layout measurement.
    initialRect: { width: 400, height: 600 },
  });

  // Invalidate virtual row offsets when the selected font size changes.
  useLayoutEffect(() => {
    rowVirtualizer.measure();
  }, [rowVirtualizer, rowHeight]);

  // Synchronize vertical and horizontal scroll to center target AST nodes when selected from other representations.
  useEffect(() => {
    const scrollContainerElement: HTMLDivElement | null = scrollContainerRef.current;
    if (!autoScroll || scrollContainerElement === null || props.isSelectionOrigin) {
      return;
    }

    if (selectedDirectFragmentIds.size === 0 && selectedContextualFragmentIds.size === 0) {
      return;
    }

    const treeScrollTarget = calculateTreeScrollTarget(
      projectedTreeRows,
      selectedDirectFragmentIds,
      selectedContextualFragmentIds,
      {
        rowHeight,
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
    autoScroll,
    rowHeight,
    projectedTreeRows,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
    props.isSelectionOrigin,
  ]);

  const focusTreeRow = (targetRowIndex: number): void => {
    const targetNode = projectedTreeRows[targetRowIndex].node;
    const targetFragmentId = targetNode.fragmentId;
    setNavigationAnnouncement({
      fragmentId: targetFragmentId,
      text: describeFragmentAnnouncement({
        fragmentId: targetFragmentId,
        label: describeTreeFragment(targetNode.label),
        relation: props.selectedRelatedFragments,
        parentByFragmentId: props.parentByFragmentId,
        optimizationChange: props.optimizationChangeHighlight,
      }),
    });
    setFocusedFragmentId(targetFragmentId);
    props.onFragmentKeyboardPreview(targetFragmentId);
    rowVirtualizer.scrollToIndex(targetRowIndex, { align: "auto" });
    // Offscreen rows receive their label after the virtualizer renders them.
    revealFocusedRow.current = !revealTreeLabel(
      scrollContainerRef.current,
      `${treeId}-row-${targetRowIndex}`,
    );
  };

  const markedRowIndex = (tabRelations?: RelatedFragments): number | null => {
    const markedRow = findMarkedFocusTarget(
      projectedTreeRows,
      projectedTreeRows[focusedRowIndex],
      tabRelations ?? props.selectedRelatedFragments,
      (treeRow) => treeRow.node.fragmentId,
    );
    if (markedRow === undefined) {
      return null;
    }
    const index = projectedTreeRows.indexOf(markedRow);
    if (tabRelations) {
      return index;
    }
    // In depth-first order, the first child is the row immediately after its parent.
    return markedRow.node.children.length > 1 ? index + 1 : index;
  };

  const enterMarkedRow = useEffectEvent((origin?: RelatedFragments) => {
    const index =
      markedRowIndex(origin) ??
      (origin && projectedTreeRows.length ? Math.max(focusedRowIndex, 0) : null);
    if (index !== null) {
      focusTreeRow(index);
    }
  });
  useEffect(() => {
    const viewport = scrollContainerRef.current;
    if (viewport) {
      return installTabFocus(viewport, (origin) => enterMarkedRow(origin));
    }
  }, []);

  function showKeyboardFocus(event: KeyboardEvent<HTMLDivElement>): void {
    const isTreeNavigationKey =
      !event.altKey &&
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", " "].includes(event.key);
    const isViewportScrollKey = event.key === "PageUp" || event.key === "PageDown";

    // Only keys that navigate, select or scroll in the tree show its keyboard focus.
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      (!isTreeNavigationKey && !isViewportScrollKey)
    ) {
      return;
    }
    setIsPointerFocused(false);
  }

  const handleTreeKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }

    if (props.keyboardPreviewFragmentId === null) {
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key) &&
        projectedTreeRows.length
      ) {
        event.preventDefault();
        focusTreeRow(markedRowIndex() ?? Math.max(focusedRowIndex, 0));
      }
      return;
    }
    if (event.key === "Escape" && !event.repeat && !event.nativeEvent.isComposing) {
      event.preventDefault();
      revealFocusedRow.current = false;
      props.onFragmentKeyboardPreview(null);
      setNavigationAnnouncement({ fragmentId: null, text: props.title ?? "Abstract Syntax Tree" });
      return;
    }

    // The shared selection status announces confirmed fragments.
    if (event.key === " " || event.key === "Enter") {
      setNavigationAnnouncement(null);
    }
    handleTreeKeyboardNavigation(
      event,
      projectedTreeRows,
      focusedRowIndex,
      focusTreeRow,
      props.onFragmentClick,
    );
  };

  const focusClickedFragment = (targetFragmentId: FragmentId): void => {
    setFocusedFragmentId(targetFragmentId);
    setNavigationAnnouncement(null);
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
  const directRows = useHighlightRows(subtreeRowRangesByFragmentId, selectedDirectFragmentIds);
  const contextualRows = useHighlightRows(
    subtreeRowRangesByFragmentId,
    selectedContextualFragmentIds,
  );
  const previewDirectRows = useHighlightRows(
    subtreeRowRangesByFragmentId,
    props.previewDirectFragmentIds,
  );
  const previewContextRows = useHighlightRows(
    subtreeRowRangesByFragmentId,
    props.previewContextualFragmentIds,
  );
  const navigationRows = useHighlightRows(subtreeRowRangesByFragmentId, navigationFragmentIds);
  const changedRows = useHighlightRows(
    subtreeRowRangesByFragmentId,
    props.optimizationChangeHighlight?.changedFragmentIds,
  );
  const highlightLayout = {
    rowHeight,
    projectedTreeRows,
    measureTreeRow,
    renderedTreeRowRange: {
      startRowIndex: virtualTreeRows.at(0)?.index ?? 0,
      endRowIndex: (virtualTreeRows.at(-1)?.index ?? -1) + 1,
    },
  };

  return (
    <div className="representation-tree-wrapper">
      <div
        ref={scrollContainerRef}
        className="representation-tree representation-tree-viewport"
        style={{ "--tree-row-height": `${rowHeight}px` } as CSSProperties}
        role="application"
        tabIndex={0}
        aria-label={props.title ?? "Abstract Syntax Tree"}
        data-keyboard-navigation={props.keyboardPreviewFragmentId !== null || undefined}
        data-pointer-focused={isPointerFocused || undefined}
        onPointerDown={() => setIsPointerFocused(true)}
        aria-description={props.navigationHint}
        aria-keyshortcuts={props.canDelete ? "Delete" : undefined}
        onBlur={() => {
          setIsPointerFocused(false);
          setNavigationAnnouncement(null);
          props.onFragmentKeyboardPreview(null);
        }}
        onKeyDownCapture={showKeyboardFocus}
        onKeyDown={handleTreeKeyDown}
      >
        {/* The live region owns node announcements for this visual tree. */}
        <div
          className="representation-tree__virtual-container"
          aria-hidden="true"
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            // Skipped rows reserve their height while rendered rows determine the shared content width.
            paddingTop: virtualTreeRows.at(0)?.start ?? 0,
          }}
        >
          {props.optimizationChangeHighlight && (
            <TreeHighlightLayer
              {...highlightLayout}
              ranges={changedRows}
              highlightKind="optimization-change"
              optimizationChangeClassName={props.optimizationChangeHighlight.className}
            />
          )}
          <TreeHighlightLayer
            {...highlightLayout}
            ranges={previewContextRows}
            highlightKind="preview-contextual"
          />
          <TreeHighlightLayer
            {...highlightLayout}
            ranges={previewDirectRows}
            highlightKind="preview-direct"
          />
          <TreeHighlightLayer {...highlightLayout} ranges={directRows} highlightKind="direct" />
          <TreeHighlightLayer
            {...highlightLayout}
            ranges={contextualRows}
            highlightKind="contextual"
          />
          {props.keyboardPreviewFragmentId !== null && measureTreeRow !== null && (
            <TreeHighlightLayer
              {...highlightLayout}
              ranges={navigationRows}
              highlightKind="navigation"
            />
          )}
          {virtualTreeRows.map((virtualTreeRow) => {
            const projectedTreeRow: ProjectedTreeNode = projectedTreeRows[virtualTreeRow.index];

            const fragmentType: FragmentType | undefined = props.fragmentById?.get(
              projectedTreeRow.node.fragmentId,
            )?.type;

            return (
              <TreeRowItem
                key={projectedTreeRow.node.fragmentId}
                isDirect={includesRow(directRows, virtualTreeRow.index)}
                changeClassName={
                  includesRow(changedRows, virtualTreeRow.index)
                    ? props.optimizationChangeHighlight?.className
                    : undefined
                }
                isOtherSourceFile={
                  props.sourceFileFragments !== undefined &&
                  !props.sourceFileFragments.has(projectedTreeRow.node.fragmentId)
                }
                projectedTreeRow={projectedTreeRow}
                rowId={`${treeId}-row-${virtualTreeRow.index}`}
                isFocused={projectedTreeRow.node.fragmentId === focusedFragmentId}
                fragmentType={fragmentType}
                onFragmentClick={props.onFragmentClick}
                onFragmentHover={props.onFragmentHover}
                onFocusFragment={focusClickedFragment}
              />
            );
          })}
        </div>
        <div className="ui-accessible-text" aria-live="polite" aria-atomic="true">
          {navigationAnnouncement && (
            <span key={navigationAnnouncement.fragmentId}>{navigationAnnouncement.text}</span>
          )}
        </div>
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
  const activeRowIndex: number = Math.max(focusedRowIndex, 0);
  const activeRow: ProjectedTreeNode = projectedTreeRows[activeRowIndex];

  switch (event.key) {
    case "ArrowRight":
    case "ArrowDown": {
      event.preventDefault();
      const nextIndex = Math.min(activeRowIndex + 1, projectedTreeRows.length - 1);
      focusTreeRow(nextIndex);
      break;
    }
    case "ArrowLeft":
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

/** Share the same subtree boundaries between the background boxes and the row text. */
function useHighlightRows(
  subtrees: ReadonlyMap<FragmentId, TreeRowRange>,
  fragmentIds?: ReadonlySet<FragmentId>,
): readonly TreeRowRange[] {
  return useMemo(
    () => (fragmentIds ? collectTreeHighlightRowRanges(subtrees, fragmentIds) : []),
    [subtrees, fragmentIds],
  );
}

function includesRow(ranges: readonly TreeRowRange[], index: number): boolean {
  return ranges.some((range) => range.startRowIndex <= index && index < range.endRowIndex);
}
