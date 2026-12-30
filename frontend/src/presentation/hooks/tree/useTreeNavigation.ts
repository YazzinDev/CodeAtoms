import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import { findMarkedFocusTarget } from "../../interaction/findMarkedFocusTarget";
import { installTabFocus } from "../../interaction/tabFocus";
import { describeFragmentAnnouncement } from "../../model/fragmentRelationDescription";
import { describeTreeFragment } from "../../model/fragmentSpeechLabels";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import type { RelatedFragments } from "../useRelatedFragmentIds";
import type { TreeViewport } from "./useTreeViewport";

export interface TreeNavigationInputs {
  readonly title?: string;
  readonly parentByFragmentId: ReadonlyMap<FragmentId, FragmentId>;
  readonly selectedRelatedFragments: RelatedFragments;
  readonly keyboardPreviewFragmentId: FragmentId | null;
  readonly optimizationChangeHighlight?: OptimizationChangeHighlight;
  readonly onFragmentClick?: (targetFragmentId: FragmentId) => void;
  readonly onFragmentKeyboardPreview: (targetFragmentId: FragmentId | null) => void;
}

/** Coordinates keyboard previews, pointer focus and announcements for the virtualized rows. */
export function useTreeNavigation(props: TreeNavigationInputs, viewport: TreeViewport) {
  const { projectedTreeRows, subtreeRanges } = viewport;
  const [isPointerFocused, setIsPointerFocused] = useState(false);
  const [focusedFragmentId, setFocusedFragmentId] = useState<FragmentId | null>(null);
  const [navigationAnnouncement, setNavigationAnnouncement] = useState<{
    readonly fragmentId: FragmentId | null;
    readonly text: string;
  } | null>(null);
  const treeId = useId();
  const focusedRowIndex =
    focusedFragmentId === null ? -1 : (subtreeRanges.get(focusedFragmentId)?.startRowIndex ?? -1);
  const rowReveal = useTreeRowReveal(viewport, treeId, focusedRowIndex);

  function focusTreeRow(targetRowIndex: number): void {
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
    rowReveal.show(targetRowIndex);
  }

  const focusEntryRow = useTreeEntryFocus(
    viewport,
    focusedRowIndex,
    props.selectedRelatedFragments,
    focusTreeRow,
  );

  function handleTreeKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    // Modified shortcuts belong to the surrounding workspace.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }

    const step = arrowStep(event.key);
    const activeRowIndex = Math.max(focusedRowIndex, 0);
    // The first arrow key enters the current selection before moving between rows.
    if (props.keyboardPreviewFragmentId === null) {
      if (step !== 0) {
        event.preventDefault();
        focusEntryRow();
      }
      return;
    }

    // Escape returns to the viewport without confirming a selection.
    if (event.key === "Escape" && !event.repeat && !event.nativeEvent.isComposing) {
      event.preventDefault();
      rowReveal.cancel();
      props.onFragmentKeyboardPreview(null);
      setNavigationAnnouncement({ fragmentId: null, text: props.title ?? "Abstract Syntax Tree" });
      return;
    }

    // The shared selection status announces confirmed fragments.
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      setNavigationAnnouncement(null);
      props.onFragmentClick?.(projectedTreeRows[activeRowIndex].node.fragmentId);
      return;
    }

    // At either end an arrow keeps the preview on the nearest available row.
    if (step !== 0) {
      event.preventDefault();
      focusTreeRow(Math.max(0, Math.min(activeRowIndex + step, projectedTreeRows.length - 1)));
    }
  }

  return {
    treeId,
    focusedFragmentId,
    navigationAnnouncement,
    focusClickedFragment: (targetFragmentId: FragmentId) => {
      setFocusedFragmentId(targetFragmentId);
      setNavigationAnnouncement(null);
    },
    viewportEvents: {
      "data-keyboard-navigation": props.keyboardPreviewFragmentId !== null || undefined,
      "data-pointer-focused": isPointerFocused || undefined,
      onPointerDown: () => setIsPointerFocused(true),
      onBlur: () => {
        setIsPointerFocused(false);
        setNavigationAnnouncement(null);
        props.onFragmentKeyboardPreview(null);
      },
      onKeyDownCapture: (event: KeyboardEvent<HTMLDivElement>) => {
        // Page keys scroll the viewport before the row handler runs.
        if (showsKeyboardFocus(event)) {
          setIsPointerFocused(false);
        }
      },
      onKeyDown: handleTreeKeyDown,
    },
  };
}

/** Tab can bring a preview from another panel. Arrow keys enter the selected subtree. */
function useTreeEntryFocus(
  { projectedTreeRows, subtreeRanges, scrollContainerRef }: TreeViewport,
  focusedRowIndex: number,
  selected: RelatedFragments,
  focusTreeRow: (targetRowIndex: number) => void,
) {
  const markedRowIndex = (tabRelations?: RelatedFragments): number | null => {
    const markedRow = findMarkedFocusTarget(
      projectedTreeRows,
      projectedTreeRows[focusedRowIndex],
      tabRelations ?? selected,
      (treeRow) => treeRow.node.fragmentId,
    );
    // The active representation may have no matches for the selection.
    if (markedRow === undefined) {
      return null;
    }
    const index = subtreeRanges.get(markedRow.node.fragmentId)!.startRowIndex;
    // Tab keeps the matched row even when it represents a group.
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
    // With no focus target the viewport keeps its current position.
    if (index !== null) {
      focusTreeRow(index);
    }
  });
  useEffect(() => {
    const viewport = scrollContainerRef.current;
    if (viewport) {
      return installTabFocus(viewport, (origin) => enterMarkedRow(origin));
    }
  }, [scrollContainerRef]);

  return () => focusTreeRow(markedRowIndex() ?? Math.max(focusedRowIndex, 0));
}

/** A label can only be revealed once the virtualizer renders its row. */
function useTreeRowReveal(
  { scrollContainerRef, virtualTreeRows, scrollToRow }: TreeViewport,
  treeId: string,
  focusedRowIndex: number,
) {
  const pending = useRef(false);

  useLayoutEffect(() => {
    // A virtual row can appear one render after the key that requested it.
    if (pending.current && virtualTreeRows.some((row) => row.index === focusedRowIndex)) {
      pending.current = !revealTreeLabel(
        scrollContainerRef.current,
        `${treeId}-row-${focusedRowIndex}`,
      );
    }
  }, [scrollContainerRef, focusedRowIndex, treeId, virtualTreeRows]);

  return {
    show(index: number) {
      scrollToRow(index);
      pending.current = !revealTreeLabel(scrollContainerRef.current, `${treeId}-row-${index}`);
    },
    cancel() {
      pending.current = false;
    },
  };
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

/** Only keys that navigate, select or scroll in the tree show its keyboard focus. */
function showsKeyboardFocus(event: KeyboardEvent<HTMLDivElement>): boolean {
  const isTreeNavigationKey =
    !event.altKey && (arrowStep(event.key) !== 0 || event.key === "Enter" || event.key === " ");
  const isViewportScrollKey = event.key === "PageUp" || event.key === "PageDown";
  return (
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    (isTreeNavigationKey || isViewportScrollKey)
  );
}

/** Both arrow axes move one row in the displayed pre-order sequence. */
function arrowStep(key: string): number {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return 1;
    case "ArrowLeft":
    case "ArrowUp":
      return -1;
    default:
      return 0;
  }
}
