import { EditorSelection, Prec, StateEffect, StateField } from "@codemirror/state";
import { EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type { Extension } from "@codemirror/state";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import type { FragmentRangeIndex, MatchedFragmentRange } from "../content/FragmentRangeIndex";
import type { RelatedFragments } from "../../hooks/useRelatedFragmentIds";
import { setFragmentHighlights } from "../highlighting/fragmentHighlightExtension";
import { installTabFocus } from "../../interaction/tabFocus";
import { findMarkedFocusTarget } from "../../interaction/findMarkedFocusTarget";
import { installKeyboardViewportScrolling } from "../../interaction/keyboardViewportScrolling";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import { describeFragmentAnnouncement } from "../../model/fragmentRelationDescription";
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

/** Navigates individual fragment occurrences from outer ranges to their children. */
export function fragmentKeyboardNavigation(
  rangeIndex: FragmentRangeIndex,
  onFragmentClick: (targetFragmentId: FragmentId) => void,
  labelByFragmentId: ReadonlyMap<FragmentId, string>,
  onFragmentKeyboardPreview: (targetFragmentId: FragmentId | null) => void,
  childrenByFragmentId: GraphIndices["childrenByFragmentId"],
  parentByFragmentId: GraphIndices["parentByFragmentId"],
  optimizationChange?: OptimizationChangeHighlight,
): Extension {
  const fragmentRanges = rangeIndex.rangesInDocumentOrder();

  return [
    keyboardFragmentRelations,
    Prec.high(
      ViewPlugin.define(
        (view) => {
          // The scrollable viewport is the single keyboard target for this representation.
          view.scrollDOM.tabIndex = 0;
          view.scrollDOM.setAttribute("role", "application");
          let navigating = false;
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
            view.scrollDOM.removeAttribute("data-pointer-focused");
          };
          const removeKeyboardViewportScrolling = installKeyboardViewportScrolling(
            view.scrollDOM,
            view.scrollDOM,
          );
          const announcement = document.createElement("div");
          announcement.className = "fragment-navigation-announcement";
          announcement.setAttribute("aria-live", "polite");
          announcement.setAttribute("aria-atomic", "true");
          view.scrollDOM.appendChild(announcement);

          const announceNavigationTarget = (targetFragment: MatchedFragmentRange): void => {
            const { fragmentId } = targetFragment;
            announcement.textContent = describeFragmentAnnouncement({
              fragmentId,
              label: labelByFragmentId.get(fragmentId) ?? fallbackFragmentLabel,
              relation: view.state.field(keyboardFragmentRelations),
              parentByFragmentId,
              optimizationChange,
            });
          };

          const focusFragmentRange = (targetRangeIndex: number): void => {
            const targetFragment = fragmentRanges[targetRangeIndex];
            announceNavigationTarget(targetFragment);
            navigating = true;
            focusedRangeIndex = targetRangeIndex;
            // Keep the start visible if the complete fragment cannot fit in the viewport.
            const range = EditorSelection.range(
              targetFragment.endOffset + 1,
              targetFragment.startOffset,
            );
            view.dispatch({
              effects: [
                EditorView.scrollIntoView(range, {
                  y: "nearest",
                  x: "nearest",
                  yMargin: 12,
                  xMargin: 0,
                }),
              ],
            });
            onFragmentKeyboardPreview(targetFragment.fragmentId);
          };

          const markedIndex = (tabRelations?: RelatedFragments): number | null => {
            const markedFragment = findMarkedFocusTarget(
              fragmentRanges,
              focusedRangeIndex === null ? undefined : fragmentRanges[focusedRangeIndex],
              tabRelations ?? view.state.field(keyboardFragmentRelations),
              (fragmentRange) => fragmentRange.fragmentId,
            );
            if (markedFragment === undefined) {
              return null;
            }
            // Tab follows the complete mapped block, including every instruction it spans.
            if (tabRelations) {
              return fragmentRanges.indexOf(markedFragment);
            }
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
            return initialRangeIndex < 0 ? null : initialRangeIndex;
          };

          const removeTabFocus = installTabFocus(view.scrollDOM, (origin) => {
            view.scrollDOM.removeAttribute("data-pointer-focused");
            const index =
              markedIndex(origin ?? view.state.field(keyboardFragmentRelations)) ??
              (origin && fragmentRanges.length ? (focusedRangeIndex ?? 0) : null);
            if (index !== null) {
              focusFragmentRange(index);
            }
          });

          const navigation = {
            handleKey(event: KeyboardEvent): boolean {
              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
                return false;
              }
              if (event.key === "Escape" && navigating && !event.repeat && !event.isComposing) {
                navigation.clearPreview();
                announcement.textContent =
                  view.scrollDOM.getAttribute("aria-label") ?? "Representation";
                return true;
              }
              if (event.key === " ") {
                if (!navigating) {
                  return true;
                }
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
              const targetRangeIndex =
                (!navigating ? (markedIndex() ?? focusedRangeIndex) : null) ??
                resolveNavigationRangeIndex(rangeLineNumbers, focusedRangeIndex, event.key);
              // At the document edge the current fragment keeps focus.
              if (targetRangeIndex === undefined) {
                return true;
              }
              focusFragmentRange(targetRangeIndex);
              return true;
            },
            clearPreview(): void {
              announcement.textContent = "";
              if (navigating) {
                navigating = false;
                onFragmentKeyboardPreview(null);
              }
            },
            usePointer(): void {
              focusedRangeIndex = null;
              navigation.clearPreview();
            },
            update(update: ViewUpdate): void {
              // Hovering another representation can end keyboard navigation without a blur.
              if (
                navigating &&
                update.transactions.some((transaction) =>
                  transaction.effects.some(
                    (effect) =>
                      effect.is(setFragmentHighlights) &&
                      effect.value.keyboardPreviewFragmentId === null,
                  ),
                )
              ) {
                navigating = false;
                announcement.textContent = "";
              }
            },
            destroy(): void {
              view.scrollDOM.removeEventListener("keydown", showKeyboardFocus, true);
              view.scrollDOM.removeEventListener("keydown", handleKeyDown);
              view.scrollDOM.removeEventListener("pointerdown", handlePointerDown, true);
              view.scrollDOM.removeEventListener("blur", handleBlur);
              removeTabFocus();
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
          // Native scrollbars receive pointer events outside the editable content.
          // Leave the default action intact so the browser can scroll and drag the thumb.
          const handlePointerDown = (): void => {
            view.scrollDOM.setAttribute("data-pointer-focused", "");
            navigation.usePointer();
          };
          const handleBlur = (): void => {
            view.scrollDOM.removeAttribute("data-pointer-focused");
            navigation.clearPreview();
          };
          view.scrollDOM.addEventListener("keydown", showKeyboardFocus, true);
          view.scrollDOM.addEventListener("keydown", handleKeyDown);
          view.scrollDOM.addEventListener("pointerdown", handlePointerDown, true);
          view.scrollDOM.addEventListener("blur", handleBlur);
          return navigation;
        },
        {
          eventHandlers: {
            mousemove() {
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
