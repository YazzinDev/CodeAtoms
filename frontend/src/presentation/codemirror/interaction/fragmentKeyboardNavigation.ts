import {
  EditorSelection,
  Prec,
  StateEffect,
  StateField,
  type SelectionRange,
} from "@codemirror/state";
import { EditorView, layer, RectangleMarker, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type { Extension } from "@codemirror/state";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import { FragmentRangeIndex } from "../content/FragmentRangeIndex";
import { resolveFragmentNavigationMappings } from "../content/resolveFragmentNavigationMappings";
import { installKeyboardViewportScrolling } from "../../interaction/keyboardViewportScrolling";
import {
  describeFragmentRelations,
  type FragmentRelationStates,
} from "../../model/fragmentRelationDescription";

export const setKeyboardFragmentRelations = StateEffect.define<FragmentRelationStates>();
const keyboardFragmentRelations = StateField.define<FragmentRelationStates>({
  create: () => ({
    selectedDirectFragmentIds: new Set(),
    selectedContextualFragmentIds: new Set(),
    previewDirectFragmentIds: new Set(),
    previewContextualFragmentIds: new Set(),
  }),
  update(relations, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setKeyboardFragmentRelations)) {
        return effect.value;
      }
    }
    return relations;
  },
});

const setNavigationRange = StateEffect.define<SelectionRange | null>();
const navigationOutline = StateField.define<SelectionRange | null>({
  create: () => null,
  update(outline, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setNavigationRange)) {
        return effect.value;
      }
    }
    return outline;
  },
});

const navigationOutlineLayer = layer({
  above: true,
  class: "fragment-navigation-layer",
  update: (update) =>
    update.startState.field(navigationOutline) !== update.state.field(navigationOutline),
  markers(view) {
    const targetRange = view.state.field(navigationOutline);
    if (targetRange === null) {
      return [];
    }
    const rangeMarkers: RectangleMarker[] = [];
    // Measure text on each visible line without extending the box to the viewport edge.
    for (const visibleRange of view.visibleRanges) {
      const visibleStart = Math.max(targetRange.from, visibleRange.from);
      const visibleEnd = Math.min(targetRange.to, visibleRange.to);
      if (visibleStart >= visibleEnd) {
        continue;
      }
      let line = view.state.doc.lineAt(visibleStart);
      while (line.from < visibleEnd) {
        const lineStart = Math.max(line.from, visibleStart);
        const lineEnd = Math.min(line.to, visibleEnd);
        if (lineStart < lineEnd) {
          rangeMarkers.push(
            ...RectangleMarker.forRange(
              view,
              "fragment-navigation-target",
              EditorSelection.range(lineStart, lineEnd),
            ),
          );
        }
        if (line.number === view.state.doc.lines) {
          break;
        }
        line = view.state.doc.line(line.number + 1);
      }
    }
    // A range containing only line breaks still needs a visible navigation target.
    if (rangeMarkers.length === 0) {
      return RectangleMarker.forRange(view, "fragment-navigation-target", targetRange);
    }
    if (rangeMarkers.length === 1) {
      return rangeMarkers;
    }
    // Enclose all visible line segments in one outer frame.
    const left = Math.min(...rangeMarkers.map((marker) => marker.left));
    const top = Math.min(...rangeMarkers.map((marker) => marker.top));
    const right = Math.max(...rangeMarkers.map((marker) => marker.left + (marker.width ?? 0)));
    const bottom = Math.max(...rangeMarkers.map((marker) => marker.top + marker.height));
    return [
      new RectangleMarker("fragment-navigation-target", left, top, right - left, bottom - top),
    ];
  },
});

/** Adds keyboard navigation using the same fragment lookup as pointer selection. */
export function fragmentKeyboardNavigation(
  content: TextContent,
  onFragmentClick: (targetFragmentId: FragmentId) => void,
  representationLabel: string,
  onFragmentKeyboardPreview: (targetFragmentId: FragmentId | null) => void,
  fragmentDepths?: ReadonlyMap<FragmentId, number>,
): Extension {
  const rangeIndex = new FragmentRangeIndex(content, fragmentDepths);
  const startOffsets = [
    ...new Set(
      resolveFragmentNavigationMappings(content).flatMap((fragmentMapping) =>
        fragmentMapping.ranges.map((textRange) => textRange.startOffset),
      ),
    ),
  ]
    .filter((offset) => offset < content.text.length)
    .sort((left, right) => left - right);

  return [
    navigationOutline,
    navigationOutlineLayer,
    keyboardFragmentRelations,
    Prec.high(
      ViewPlugin.define(
        (view) => {
          let navigationOffset: number | null = null;
          let keyboardNavigationActive = false;
          let previousNavigationFragmentId: FragmentId | undefined;
          // Show focus when keyboard input controls this representation.
          const showKeyboardFocus = (event: KeyboardEvent): void => {
            const isFragmentNavigationKey =
              !event.altKey &&
              ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key);
            const isViewportScrollKey = event.key === "PageUp" || event.key === "PageDown";

            // Other keys do not navigate or scroll the representation.
            if (
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              (!isFragmentNavigationKey && !isViewportScrollKey)
            ) {
              return;
            }
            view.dom.parentElement?.classList.remove("representation-editor--pointer-focused");
          };
          view.contentDOM.addEventListener("keydown", showKeyboardFocus, true);
          const removeKeyboardViewportScrolling = installKeyboardViewportScrolling(
            view.contentDOM,
            view.scrollDOM,
          );
          const announcement = document.createElement("div");
          announcement.className = "fragment-navigation-announcement";
          announcement.setAttribute("aria-live", "polite");
          announcement.setAttribute("aria-atomic", "true");
          view.dom.appendChild(announcement);

          const announceNavigationTarget = (offset: number, includePreview: boolean): void => {
            const targetFragment = rangeIndex.findMostSpecificFragmentRangeAt(offset);
            const targetLine = view.state.doc.lineAt(offset);
            const fragmentText = targetFragment
              ? content.text
                  .slice(targetFragment.startOffset, targetFragment.endOffset + 1)
                  .replace(/\s+/g, " ")
                  .trim()
              : targetLine.text.trim();
            const shortFragmentText =
              fragmentText.length > 100 ? `${fragmentText.slice(0, 97)}...` : fragmentText;
            const relationDescription = targetFragment
              ? describeFragmentRelations(
                  targetFragment.fragmentId,
                  view.state.field(keyboardFragmentRelations),
                  includePreview,
                )
              : "";
            announcement.textContent = `${representationLabel}, line ${targetLine.number}, column ${offset - targetLine.from + 1}: ${shortFragmentText}${relationDescription ? `. ${relationDescription}` : ""}`;
          };

          return {
            update(update: ViewUpdate): void {
              if (!keyboardNavigationActive || navigationOffset === null) {
                return;
              }
              const previousRelations = update.startState.field(keyboardFragmentRelations);
              const currentRelations = update.state.field(keyboardFragmentRelations);
              // Selection announcements are handled by the shared live region.
              if (
                previousRelations.selectedDirectFragmentIds !==
                  currentRelations.selectedDirectFragmentIds ||
                previousRelations.selectedContextualFragmentIds !==
                  currentRelations.selectedContextualFragmentIds
              ) {
                return;
              }
              if (
                previousRelations.previewDirectFragmentIds !==
                  currentRelations.previewDirectFragmentIds ||
                previousRelations.previewContextualFragmentIds !==
                  currentRelations.previewContextualFragmentIds
              ) {
                announceNavigationTarget(navigationOffset, true);
              }
            },
            handleKey(event: KeyboardEvent): boolean {
              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
                return false;
              }
              if (event.key === " ") {
                if (navigationOffset === null) {
                  return true;
                }
                const targetFragmentId = rangeIndex.findMostSpecificFragmentIdAt(navigationOffset);
                if (targetFragmentId !== undefined) {
                  event.stopPropagation();
                  announcement.textContent = "";
                  onFragmentClick(targetFragmentId);
                }
                return true;
              }
              if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
                return false;
              }
              const targetOffset = resolveNavigationOffset(
                view,
                startOffsets,
                navigationOffset,
                event.key,
              );
              if (targetOffset !== undefined) {
                navigationOffset = targetOffset;
                keyboardNavigationActive = true;
                const targetFragment = rangeIndex.findMostSpecificFragmentRangeAt(targetOffset);
                announceNavigationTarget(
                  targetOffset,
                  targetFragment?.fragmentId === previousNavigationFragmentId,
                );
                previousNavigationFragmentId = targetFragment?.fragmentId;
                view.dispatch({
                  effects: [
                    setNavigationRange.of(
                      targetFragment
                        ? EditorSelection.range(
                            targetFragment.startOffset,
                            targetFragment.endOffset + 1,
                          )
                        : null,
                    ),
                    EditorView.scrollIntoView(targetOffset, {
                      y: "nearest",
                      x: "nearest",
                      yMargin: 12,
                      xMargin: 12,
                    }),
                  ],
                });
                onFragmentKeyboardPreview(targetFragment?.fragmentId ?? null);
              }
              return true;
            },
            restorePreview(): void {
              if (keyboardNavigationActive && navigationOffset !== null) {
                onFragmentKeyboardPreview(
                  rangeIndex.findMostSpecificFragmentIdAt(navigationOffset) ?? null,
                );
              }
            },
            clearPreview(): void {
              if (keyboardNavigationActive) {
                announcement.textContent = "";
                onFragmentKeyboardPreview(null);
              }
            },
            usePointer(): void {
              if (keyboardNavigationActive) {
                keyboardNavigationActive = false;
                navigationOffset = null;
                previousNavigationFragmentId = undefined;
                announcement.textContent = "";
                onFragmentKeyboardPreview(null);
                view.dispatch({ effects: setNavigationRange.of(null) });
              }
            },
            destroy(): void {
              view.contentDOM.removeEventListener("keydown", showKeyboardFocus, true);
              removeKeyboardViewportScrolling();
              announcement.remove();
            },
          };
        },
        {
          eventHandlers: {
            keydown(event) {
              return this.handleKey(event);
            },
            focus() {
              this.restorePreview();
            },
            blur(_event, view) {
              view.dom.parentElement?.classList.remove("representation-editor--pointer-focused");
              this.clearPreview();
            },
            mousemove() {
              this.usePointer();
            },
            mousedown() {
              this.usePointer();
            },
          },
        },
      ),
    ),
  ];
}

/** Finds the next start in document order or the nearest start on the next mapped line. */
function resolveNavigationOffset(
  view: EditorView,
  offsets: readonly number[],
  currentOffset: number | null,
  key: string,
): number | undefined {
  if (offsets.length === 0) {
    return undefined;
  }
  if (currentOffset === null) {
    return key === "ArrowUp" || key === "ArrowLeft" ? offsets[offsets.length - 1] : offsets[0];
  }
  if (key === "ArrowRight") {
    return offsets.find((offset) => offset > currentOffset);
  }
  if (key === "ArrowLeft") {
    return offsets.findLast((offset) => offset < currentOffset);
  }
  const currentLine = view.state.doc.lineAt(currentOffset);
  const currentColumn = currentOffset - currentLine.from;
  const direction = key === "ArrowDown" ? 1 : -1;
  const currentIndex = offsets.indexOf(currentOffset);
  let targetIndex = currentIndex + direction;
  while (
    targetIndex >= 0 &&
    targetIndex < offsets.length &&
    view.state.doc.lineAt(offsets[targetIndex]).number === currentLine.number
  ) {
    targetIndex += direction;
  }
  if (targetIndex < 0 || targetIndex >= offsets.length) {
    return undefined;
  }
  const targetLine = view.state.doc.lineAt(offsets[targetIndex]);
  let closestOffset = offsets[targetIndex];
  while (
    targetIndex >= 0 &&
    targetIndex < offsets.length &&
    view.state.doc.lineAt(offsets[targetIndex]).number === targetLine.number
  ) {
    const candidateOffset = offsets[targetIndex];
    const candidateDistance = Math.abs(candidateOffset - targetLine.from - currentColumn);
    const closestDistance = Math.abs(closestOffset - targetLine.from - currentColumn);
    if (
      candidateDistance < closestDistance ||
      (candidateDistance === closestDistance && candidateOffset < closestOffset)
    ) {
      closestOffset = candidateOffset;
    }
    targetIndex += direction;
  }
  return closestOffset;
}
