import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { FragmentType } from "../../../domain/model/fragment/FragmentType";
import type { TreeContent } from "../../../domain/model/representation/content/TreeContent";
import {
  projectTreeRows,
  type ProjectedTreeNode,
} from "../../../application/services/TreeRowProjectionService";
import type { FragmentDecoration } from "../../model/FragmentDecoration";
import { TreeRowItem } from "../molecules/TreeRowItem";
import "./TreeRepresentationViewer.css";
import { calculateTreeScrollTarget } from "../../../application/services/RepresentationScrollService";

export type TreeHighlightType = "direct" | "contextual" | null;

export interface NodeHighlightResolution {
  readonly highlightType: TreeHighlightType;
  readonly previewType: TreeHighlightType;
  readonly labelClassName: string;
}

interface TreeRepresentationViewerProps {
  readonly content: TreeContent;
  readonly selectedDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly selectedContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly fragmentTypeById?: ReadonlyMap<FragmentId, FragmentType>;
  readonly fragmentDecoration?: FragmentDecoration;
  readonly isSelectionOrigin?: boolean;
  readonly onFragmentClick?: (targetFragmentId: FragmentId) => void;
  readonly onFragmentHover?: (targetFragmentId: FragmentId | null) => void;
}

const ESTIMATED_ROW_HEIGHT_PX = 24;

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

  const rowVirtualizer = useVirtualizer({
    // count informs the virtualizer of the total items in the dataset, enabling it to compute
    // the full scroll height (count * estimateSize) and accurate scrollbar thumb proportions.
    count: projectedTreeRows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT_PX,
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

  return (
    <div
      ref={scrollContainerRef}
      className="representation-tree representation-tree-viewport"
      role="tree"
      tabIndex={0}
      aria-label="Abstract Syntax Tree"
      onKeyDown={handleTreeKeyDown}
    >
      <div
        className="representation-tree__virtual-container"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
          minWidth: "max-content",
          width: "100%",
        }}
      >
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          // Data mapping: Retrieve the linearized AST node model for this virtual window slice.
          const projectedRow: ProjectedTreeNode = projectedTreeRows[virtualRow.index];

          // Focus state: Evaluate WAI-ARIA keyboard navigation focus for accessibility.
          const isRowFocused: boolean = focusedFragmentId === projectedRow.node.fragmentId;

          // Highlight resolution: Determine whether this node is directly selected,
          // contextually selected, or inherits preview highlighting from an ancestor.
          const highlightResolution = resolveTreeNodeHighlight(
            projectedRow.node.fragmentId,
            projectedRow.ancestorFragmentIds,
            props.selectedDirectFragmentIds,
            props.selectedContextualFragmentIds,
            props.previewDirectFragmentIds,
            props.previewContextualFragmentIds,
          );

          // Descendants share their marked ancestor's appearance in the tree.
          const isDecoratedFragment =
            props.fragmentDecoration?.fragmentIds.has(projectedRow.node.fragmentId) ||
            projectedRow.ancestorFragmentIds.some((ancestorFragmentId) =>
              props.fragmentDecoration?.fragmentIds.has(ancestorFragmentId),
            );
          const decorationClass = isDecoratedFragment
            ? ` ${props.fragmentDecoration?.className}`
            : "";

          // Semantic categorization: Lookup the AST fragment type to select the appropriate icon.
          const fragmentType: FragmentType | undefined = props.fragmentTypeById?.get(
            projectedRow.node.fragmentId,
          );

          // DOM rendering: Passes the pixel position virtualRow.start for hardware-accelerated transform: translateY(...).

          return (
            <TreeRowItem
              key={projectedRow.node.fragmentId}
              projectedRow={projectedRow}
              virtualRowStart={virtualRow.start}
              isFocused={isRowFocused}
              labelClassName={highlightResolution.labelClassName + decorationClass}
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

/**
 * Resolves highlighting for a tree node independently of DOM hierarchy.
 *
 * Traditional DOM-nested components inherit visual styles through parent markup.
 * In a virtualized list, only visible rows exist in the DOM, so highlight inheritance
 * must be computed explicitly from the node's logical ancestor path.
 */
export function resolveTreeNodeHighlight(
  targetFragmentId: FragmentId,
  ancestorFragmentIds: readonly FragmentId[],
  selectedDirectFragmentIds: ReadonlySet<FragmentId>,
  selectedContextualFragmentIds: ReadonlySet<FragmentId>,
  previewDirectFragmentIds: ReadonlySet<FragmentId>,
  previewContextualFragmentIds: ReadonlySet<FragmentId>,
): NodeHighlightResolution {
  const inheritedHighlightType = resolveAncestorHighlightType(
    ancestorFragmentIds,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
  );

  const effectiveHighlightType = resolveNodeHighlightType(
    targetFragmentId,
    inheritedHighlightType,
    selectedDirectFragmentIds,
    selectedContextualFragmentIds,
  );

  const inheritedPreviewType = resolveAncestorHighlightType(
    ancestorFragmentIds,
    previewDirectFragmentIds,
    previewContextualFragmentIds,
  );

  const effectivePreviewType = resolveNodeHighlightType(
    targetFragmentId,
    inheritedPreviewType,
    previewDirectFragmentIds,
    previewContextualFragmentIds,
  );

  const labelClassName = buildTreeLabelClassName(effectiveHighlightType, effectivePreviewType);

  return {
    highlightType: effectiveHighlightType,
    previewType: effectivePreviewType,
    labelClassName,
  };
}

/**
 * Checks ancestor path from closest parent upwards to determine inherited highlight.
 */
function resolveAncestorHighlightType(
  ancestorFragmentIds: readonly FragmentId[],
  directFragmentIds: ReadonlySet<FragmentId>,
  contextualFragmentIds: ReadonlySet<FragmentId>,
): TreeHighlightType {
  for (let index = ancestorFragmentIds.length - 1; index >= 0; index--) {
    const ancestorId = ancestorFragmentIds[index];
    if (directFragmentIds.has(ancestorId)) {
      return "direct";
    }
    if (contextualFragmentIds.has(ancestorId)) {
      return "contextual";
    }
  }
  return null;
}

/**
 * Direct selection on the node takes precedence over contextual or inherited highlighting.
 */
function resolveNodeHighlightType(
  fragmentId: FragmentId,
  inheritedType: TreeHighlightType,
  directFragmentIds: ReadonlySet<FragmentId>,
  contextualFragmentIds: ReadonlySet<FragmentId>,
): TreeHighlightType {
  if (directFragmentIds.has(fragmentId)) {
    return "direct";
  }
  if (contextualFragmentIds.has(fragmentId) && inheritedType !== "direct") {
    return "contextual";
  }
  return inheritedType;
}

/**
 * Composes CSS classes matching the design specifications:
 * - Direct confirmed highlight: background highlight
 * - Direct preview: translucent background preview (only when not confirmed direct)
 * - Contextual confirmed: dashed outline
 * - Contextual preview: translucent dashed outline
 */
function buildTreeLabelClassName(
  highlightType: TreeHighlightType,
  previewType: TreeHighlightType,
): string {
  let className = "representation-tree__label";

  if (highlightType === "direct") {
    className += " representation-tree__label--highlighted";
  } else if (previewType === "direct") {
    className += " representation-tree__label--preview";
  }

  if (highlightType === "contextual") {
    className += " representation-tree__label--contextual";
  } else if (highlightType !== "direct" && previewType === "contextual") {
    className += " representation-tree__label--preview-contextual";
  }

  return className;
}
