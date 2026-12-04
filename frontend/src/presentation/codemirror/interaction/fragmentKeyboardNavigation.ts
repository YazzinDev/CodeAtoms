import {
  EditorSelection,
  Prec,
  StateEffect,
  StateField,
  type SelectionRange,
} from "@codemirror/state";
import { EditorView, layer, RectangleMarker, ViewPlugin } from "@codemirror/view";
import type { Extension } from "@codemirror/state";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import type { FragmentRangeIndex, MatchedFragmentRange } from "../content/FragmentRangeIndex";
import type { RelatedFragments } from "../../hooks/useRelatedFragmentIds";
import { findMarkedFocusTarget } from "../../interaction/findMarkedFocusTarget";
import { installKeyboardViewportScrolling } from "../../interaction/keyboardViewportScrolling";
import { describeFragmentRelation } from "../../model/fragmentRelationDescription";
import { fallbackFragmentLabel } from "../../model/fragmentSpeechLabels";

export const setKeyboardFragmentRelations = StateEffect.define<RelatedFragments>();
const keyboardFragmentRelations = StateField.define<RelatedFragments>({
  create: () => ({
    directFragmentIds: new Set(),
    contextualFragmentIds: new Set(),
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

/** Navigates individual fragment occurrences from outer ranges to their children. */
export function fragmentKeyboardNavigation(
  rangeIndex: FragmentRangeIndex,
  onFragmentClick: (targetFragmentId: FragmentId) => void,
  labelByFragmentId: ReadonlyMap<FragmentId, string>,
  onFragmentKeyboardPreview: (targetFragmentId: FragmentId | null) => void,
  childrenByFragmentId: GraphIndices["childrenByFragmentId"],
  parentByFragmentId: GraphIndices["parentByFragmentId"],
): Extension {
  const fragmentRanges = rangeIndex.rangesInDocumentOrder();

  return [
    EditorView.editorAttributes.of({ role: "application", tabindex: "0" }),
    navigationOutline,
    navigationOutlineLayer,
    keyboardFragmentRelations,
    Prec.high(
      ViewPlugin.define(
        (view) => {
          let focusedRangeIndex: number | null = null;
          const rangeLineNumbers = fragmentRanges.map(
            (fragmentRange) => view.state.doc.lineAt(fragmentRange.startOffset).number,
          );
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
          const removeKeyboardViewportScrolling = installKeyboardViewportScrolling(
            view.dom,
            view.scrollDOM,
          );
          const announcement = document.createElement("div");
          announcement.className = "fragment-navigation-announcement";
          announcement.setAttribute("aria-live", "polite");
          announcement.setAttribute("aria-atomic", "true");
          view.dom.appendChild(announcement);

          const announceNavigationTarget = (targetFragment: MatchedFragmentRange): void => {
            const fragmentLabel =
              labelByFragmentId.get(targetFragment.fragmentId) ?? fallbackFragmentLabel;
            const relationDescription = describeFragmentRelation(
              targetFragment.fragmentId,
              view.state.field(keyboardFragmentRelations),
              parentByFragmentId,
            );
            announcement.textContent = `${fragmentLabel}. ${relationDescription}.`;
          };

          const focusFragmentRange = (targetRangeIndex: number): void => {
            const targetFragment = fragmentRanges[targetRangeIndex];
            announceNavigationTarget(targetFragment);
            focusedRangeIndex = targetRangeIndex;
            view.dispatch({
              effects: [
                setNavigationRange.of(
                  EditorSelection.range(targetFragment.startOffset, targetFragment.endOffset + 1),
                ),
                EditorView.scrollIntoView(targetFragment.startOffset, {
                  y: "nearest",
                  x: "nearest",
                  yMargin: 12,
                  xMargin: 12,
                }),
              ],
            });
            onFragmentKeyboardPreview(targetFragment.fragmentId);
          };

          const navigation = {
            handleKey(event: KeyboardEvent): boolean {
              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
                return false;
              }
              if (event.key === " ") {
                const focusedFragment =
                  focusedRangeIndex === null ? undefined : fragmentRanges[focusedRangeIndex];
                if (focusedFragment !== undefined) {
                  event.stopPropagation();
                  announcement.textContent = "";
                  onFragmentClick(focusedFragment.fragmentId);
                }
                return true;
              }
              if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
                return false;
              }
              const targetRangeIndex = resolveNavigationRangeIndex(
                rangeLineNumbers,
                focusedRangeIndex,
                event.key,
              );
              // At the document edge the current fragment keeps focus.
              if (targetRangeIndex === undefined) {
                return true;
              }
              focusFragmentRange(targetRangeIndex);
              return true;
            },
            focusRepresentation(): void {
              // A pointer click focuses the editor before resolving the clicked character.
              if (
                view.dom.parentElement?.classList.contains("representation-editor--pointer-focused")
              ) {
                return;
              }
              const markedFragment = findMarkedFocusTarget(
                fragmentRanges,
                focusedRangeIndex === null ? undefined : fragmentRanges[focusedRangeIndex],
                view.state.field(keyboardFragmentRelations),
                (fragmentRange) => fragmentRange.fragmentId,
              );
              // A marked occurrence sets the starting point for navigation in this editor.
              if (markedFragment !== undefined) {
                const childFragmentIds = childrenByFragmentId.get(markedFragment.fragmentId) ?? [];
                // Single-line instructions remain available before their operands.
                const spansMultipleLines =
                  view.state.doc.lineAt(markedFragment.startOffset).number !==
                  view.state.doc.lineAt(markedFragment.endOffset).number;
                const initialFocusRange = spansMultipleLines
                  ? rangeIndex.resolveBlockFocusRange(markedFragment, childFragmentIds)
                  : markedFragment;
                const initialRangeIndex = fragmentRanges.findIndex(
                  (fragmentRange) =>
                    fragmentRange.fragmentId === initialFocusRange.fragmentId &&
                    fragmentRange.startOffset === initialFocusRange.startOffset &&
                    fragmentRange.endOffset === initialFocusRange.endOffset,
                );
                if (initialRangeIndex >= 0) {
                  focusFragmentRange(initialRangeIndex);
                }
                return;
              }
              // Resume manual navigation when the selection has no target in this editor.
              if (focusedRangeIndex !== null) {
                focusFragmentRange(focusedRangeIndex);
              }
            },
            clearPreview(): void {
              if (focusedRangeIndex !== null) {
                announcement.textContent = "";
                onFragmentKeyboardPreview(null);
              }
            },
            usePointer(): void {
              if (focusedRangeIndex !== null) {
                focusedRangeIndex = null;
                announcement.textContent = "";
                onFragmentKeyboardPreview(null);
                view.dispatch({ effects: setNavigationRange.of(null) });
              }
            },
            destroy(): void {
              view.dom.removeEventListener("keydown", showKeyboardFocus, true);
              view.dom.removeEventListener("keydown", handleKeyDown);
              view.dom.removeEventListener("focus", navigation.focusRepresentation);
              view.dom.removeEventListener("blur", handleBlur);
              removeKeyboardViewportScrolling();
              announcement.remove();
            },
          };

          // Fragment navigation focuses the viewport so the text cursor has no keyboard focus.
          const handleKeyDown = (event: KeyboardEvent): void => {
            if (navigation.handleKey(event)) {
              event.preventDefault();
            }
          };
          const handleBlur = (): void => {
            view.dom.parentElement?.classList.remove("representation-editor--pointer-focused");
            navigation.clearPreview();
          };
          view.dom.addEventListener("keydown", showKeyboardFocus, true);
          view.dom.addEventListener("keydown", handleKeyDown);
          view.dom.addEventListener("focus", navigation.focusRepresentation);
          view.dom.addEventListener("blur", handleBlur);
          return navigation;
        },
        {
          eventHandlers: {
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

/** Moves between occurrences horizontally and enters mapped lines at their first fragment. */
function resolveNavigationRangeIndex(
  rangeLineNumbers: readonly number[],
  currentRangeIndex: number | null,
  key: string,
): number | undefined {
  if (rangeLineNumbers.length === 0) {
    return undefined;
  }
  if (currentRangeIndex === null) {
    return key === "ArrowUp" || key === "ArrowLeft"
      ? rangeLineNumbers.indexOf(rangeLineNumbers[rangeLineNumbers.length - 1])
      : 0;
  }

  const direction = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
  let targetRangeIndex = currentRangeIndex + direction;
  if (key === "ArrowRight" || key === "ArrowLeft") {
    return targetRangeIndex >= 0 && targetRangeIndex < rangeLineNumbers.length
      ? targetRangeIndex
      : undefined;
  }

  // Skip all nested occurrences on the current line and any unmapped or empty lines.
  const currentLine = rangeLineNumbers[currentRangeIndex];
  while (
    targetRangeIndex >= 0 &&
    targetRangeIndex < rangeLineNumbers.length &&
    rangeLineNumbers[targetRangeIndex] === currentLine
  ) {
    targetRangeIndex += direction;
  }
  if (targetRangeIndex < 0 || targetRangeIndex >= rangeLineNumbers.length) {
    return undefined;
  }

  // The first occurrence on the destination line is its outermost fragment at that start.
  const targetLine = rangeLineNumbers[targetRangeIndex];
  while (targetRangeIndex > 0 && rangeLineNumbers[targetRangeIndex - 1] === targetLine) {
    targetRangeIndex--;
  }
  return targetRangeIndex;
}
