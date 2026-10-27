import type { Extension, SelectionRange, StateEffectType, Transaction } from "@codemirror/state";
import { EditorSelection, StateEffect, StateField } from "@codemirror/state";
import type { DecorationSet, ViewUpdate } from "@codemirror/view";
import { Decoration, EditorView, layer, RectangleMarker } from "@codemirror/view";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { TextRange } from "../../domain/model/representation/content/TextRange";
import type { TextContent } from "../../domain/model/representation/content/TextContent";

// --- Types ---

export interface FragmentHighlights {
  readonly selectedDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly selectedContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly hoveredFragmentId?: FragmentId | null;
}

type HighlightState = Readonly<{
  selectedDirectRanges: readonly SelectionRange[];
  selectedContextualRanges: readonly SelectionRange[];
  previewDirectRanges: readonly SelectionRange[];
  previewContextualRanges: readonly SelectionRange[];
  hoverLinkDecorations: DecorationSet;
}>;

type FragmentRanges = ReadonlyMap<FragmentId, readonly SelectionRange[]>;

// --- Configuration ---

const hoverLinkMark = Decoration.mark({ class: "cm-fragment-hovered-link" });

type LayerRangeKey = keyof Omit<HighlightState, "hoverLinkDecorations">;

/** Maps each highlight layer to its CSS class. Order = draw priority (earlier = on top). */
const LAYER_CONFIG: readonly {
  rangeKey: LayerRangeKey;
  className: string;
}[] = [
  { rangeKey: "selectedDirectRanges", className: "fragment-highlight" },
  { rangeKey: "selectedContextualRanges", className: "fragment-contextual" },
  { rangeKey: "previewDirectRanges", className: "fragment-preview" },
  { rangeKey: "previewContextualRanges", className: "fragment-preview-contextual" },
];

const EMPTY_HIGHLIGHT_STATE: HighlightState = {
  selectedDirectRanges: [],
  selectedContextualRanges: [],
  previewDirectRanges: [],
  previewContextualRanges: [],
  hoverLinkDecorations: Decoration.none,
};

export const setFragmentHighlights: StateEffectType<FragmentHighlights> =
  StateEffect.define<FragmentHighlights>();

// --- Main Extension ---

/**
 * Highlights text ranges for selected/previewed fragments and decorates hovered fragments.
 * Selection layers draw above preview layers, all behind text.
 * Recreate when the representation's content changes.
 *
 * Returns a StateField, which is itself an Extension. It bundles
 * its own state logic (create/update) with the 4 layer extensions it provides.
 */
export function fragmentHighlightExtension(content: TextContent): StateField<HighlightState> {
  const rangesByFragmentId: FragmentRanges = indexFragmentHighlightRanges(content);

  return StateField.define<HighlightState>({
    create: (): HighlightState => EMPTY_HIGHLIGHT_STATE,

    update(previous: HighlightState, transaction: Transaction): HighlightState {
      // Last highlight effect event in the transaction wins.
      const effect: StateEffect<FragmentHighlights> | undefined = transaction.effects.findLast(
        (e): e is StateEffect<FragmentHighlights> => e.is(setFragmentHighlights),
      );
      if (effect !== undefined) {
        // If there was at least one highlight StateEffect, rebuild state
        return buildHighlightState(rangesByFragmentId, effect.value, content.text);
      }
      // No highlight effect -> preserve current state, skip redraw.
      return previous;
    },

    // Runs once on creation and returns 4 layer extensions and the hover link decoration facet.
    // Layers persist for the editor's lifetime and redraw via their own update/markers callbacks.
    provide: (highlightState: StateField<HighlightState>): Extension[] => {
      return [
        ...LAYER_CONFIG.map(({ rangeKey, className }) =>
          createHighlightLayer(highlightState, rangeKey, className),
        ),
        EditorView.decorations.from(
          highlightState,
          (state: HighlightState): DecorationSet => state.hoverLinkDecorations,
        ),
      ];
    },
  });
}

// --- Range Indexing ---

/**
 * Builds a fragment ID → CodeMirror ranges lookup.
 * Domain uses inclusive ends, while CodeMirror uses exclusive ends: 3..5 → [3, 6).
 */
function indexFragmentHighlightRanges(content: TextContent): FragmentRanges {
  const rangesByFragmentId: Map<FragmentId, SelectionRange[]> = new Map();

  for (const fragmentMapping of content.fragmentMappings) {
    const existingRanges: SelectionRange[] =
      rangesByFragmentId.get(fragmentMapping.fragmentId) ?? [];
    const convertedRanges: SelectionRange[] = fragmentMapping.ranges.map(
      (textRange: TextRange): SelectionRange =>
        EditorSelection.range(textRange.startOffset, textRange.endOffset + 1),
    );
    existingRanges.push(...convertedRanges);
    rangesByFragmentId.set(fragmentMapping.fragmentId, existingRanges);
  }

  return rangesByFragmentId;
}

// --- State Resolution ---

/** Resolves fragment IDs to highlight layer ranges and hover link decorations. */
function buildHighlightState(
  rangesByFragmentId: FragmentRanges,
  highlights: FragmentHighlights,
  text: string,
): HighlightState {
  // Check whether the hovered fragment belongs to this representation.
  // Because fragment IDs are specific to each representation, other panels
  // find no entry in their lookup map and receive an empty range list.
  const hoveredCharacterRanges: readonly SelectionRange[] = highlights.hoveredFragmentId
    ? (rangesByFragmentId.get(highlights.hoveredFragmentId) ?? [])
    : [];

  // Apply the link underline decoration only to the representation containing the hovered fragment.
  const linkUnderlineDecorations: DecorationSet =
    hoveredCharacterRanges.length > 0
      ? Decoration.set(
          hoveredCharacterRanges.map((characterRange: SelectionRange) =>
            hoverLinkMark.range(characterRange.from, characterRange.to),
          ),
          true,
        )
      : Decoration.none;

  return {
    selectedDirectRanges: collectFragmentHighlightRanges(
      rangesByFragmentId,
      highlights.selectedDirectFragmentIds,
    ),
    selectedContextualRanges: mergeConsecutiveRanges(
      collectFragmentHighlightRanges(rangesByFragmentId, highlights.selectedContextualFragmentIds),
      text,
    ),
    previewDirectRanges: collectFragmentHighlightRanges(
      rangesByFragmentId,
      highlights.previewDirectFragmentIds,
    ),
    previewContextualRanges: mergeConsecutiveRanges(
      collectFragmentHighlightRanges(rangesByFragmentId, highlights.previewContextualFragmentIds),
      text,
    ),
    hoverLinkDecorations: linkUnderlineDecorations,
  };
}

/** Gathers ranges for the given IDs. EditorSelection.create sorts and merges overlaps. */
function collectFragmentHighlightRanges(
  rangesByFragmentId: FragmentRanges,
  fragmentIds: ReadonlySet<FragmentId>,
): readonly SelectionRange[] {
  const collectedRanges: SelectionRange[] = [...fragmentIds].flatMap(
    (fragmentId: FragmentId): readonly SelectionRange[] => rangesByFragmentId.get(fragmentId) ?? [],
  );
  return collectedRanges.length === 0 ? [] : EditorSelection.create(collectedRanges).ranges;
}

/**
 * Merges consecutive ranges that touch, overlap, or are separated only
 * by whitespace and newlines, creating a single bounding box interval.
 */
export function mergeConsecutiveRanges(
  fragmentTextRanges: readonly SelectionRange[],
  documentText: string,
): readonly SelectionRange[] {
  // With zero or one range, there is nothing to merge.
  if (fragmentTextRanges.length <= 1) {
    return fragmentTextRanges;
  }

  // Sort ranges from left to right through the document.
  const sortedRanges: SelectionRange[] = [...fragmentTextRanges].sort(
    (firstRange, secondRange) =>
      firstRange.from - secondRange.from || firstRange.to - secondRange.to,
  );

  const consolidatedRanges: SelectionRange[] = [];
  let activeMergedRange: SelectionRange = sortedRanges[0];

  for (let rangeIndex = 1; rangeIndex < sortedRanges.length; rangeIndex++) {
    const candidateRange: SelectionRange = sortedRanges[rangeIndex];

    // If the next range overlaps or directly touches the current range, merge them.
    if (candidateRange.from <= activeMergedRange.to) {
      activeMergedRange = EditorSelection.range(
        activeMergedRange.from,
        Math.max(activeMergedRange.to, candidateRange.to),
      );
      continue;
    }

    // If the gap between them is only spaces or newlines (like multiple VM instructions),
    // merge them into one box.
    const gapText: string = documentText.slice(activeMergedRange.to, candidateRange.from);
    const gapContainsOnlyWhitespace: boolean = gapText.trim().length === 0;

    if (gapContainsOnlyWhitespace) {
      activeMergedRange = EditorSelection.range(
        activeMergedRange.from,
        Math.max(activeMergedRange.to, candidateRange.to),
      );
      continue;
    }

    // If real code sits between them, save the current box and start a new one.
    consolidatedRanges.push(activeMergedRange);
    activeMergedRange = candidateRange;
  }

  // Save the last box.
  consolidatedRanges.push(activeMergedRange);
  return consolidatedRanges;
}

// --- Layer Rendering ---

/**
 * Checks whether a direct highlight range covers the full substantive text of its lines.
 */
function shouldExtendHighlightAcrossLines(
  highlightedRange: SelectionRange,
  editorView: EditorView,
): boolean {
  const document = editorView.state.doc;
  const lastIndex =
    highlightedRange.to > highlightedRange.from ? highlightedRange.to - 1 : highlightedRange.to;

  if (highlightedRange.from < 0 || lastIndex > document.length) {
    return false;
  }

  const startingLine = document.lineAt(highlightedRange.from);
  const endingLine = document.lineAt(lastIndex);

  for (let lineNumber = startingLine.number; lineNumber <= endingLine.number; lineNumber++) {
    const editorLine = document.line(lineNumber);
    const lineText = editorLine.text;
    const firstNonSpaceOffset = lineText.search(/\S/);

    // Empty lines with no text do not count as substantive content.
    if (firstNonSpaceOffset === -1) {
      continue;
    }

    const substantiveStart = editorLine.from + firstNonSpaceOffset;
    const substantiveEnd = editorLine.from + lineText.trimEnd().length;

    // The highlight must cover the entire written content of this line.
    if (highlightedRange.from > substantiveStart || highlightedRange.to < substantiveEnd) {
      return false;
    }
  }

  return true;
}

/** Creates a behind-text layer that draws rectangles for one set of highlight ranges. */
function createHighlightLayer(
  highlightState: StateField<HighlightState>,
  rangeKey: LayerRangeKey,
  className: string,
): Extension {
  const isContextual = className.includes("contextual");

  return layer({
    above: false,
    class: `${className}-layer`,
    // Redraw whenever highlight state changes so selection and preview layers stay in sync.
    update: (update: ViewUpdate): boolean =>
      update.startState.field(highlightState) !== update.state.field(highlightState),
    markers: (view: EditorView): readonly RectangleMarker[] => {
      const activeHighlights: HighlightState = view.state.field(highlightState);
      const isDirectHighlight =
        rangeKey === "selectedDirectRanges" || rangeKey === "previewDirectRanges";

      return activeHighlights[rangeKey].flatMap(
        (targetRange: SelectionRange): readonly RectangleMarker[] => {
          const generatedMarkers: readonly RectangleMarker[] = RectangleMarker.forRange(
            view,
            className,
            targetRange,
          );

          if (generatedMarkers.length === 0) {
            return generatedMarkers;
          }

          const isFullLine =
            isDirectHighlight && shouldExtendHighlightAcrossLines(targetRange, view);

          if (isFullLine) {
            const availableEditorWidth = Math.max(
              view.scrollDOM?.clientWidth ?? 0,
              view.contentDOM?.scrollWidth ?? 0,
              view.contentDOM?.clientWidth ?? 0,
            );

            return generatedMarkers.map((marker) => {
              const fullLineWidth =
                availableEditorWidth > 0
                  ? Math.max(marker.width ?? 0, availableEditorWidth - marker.left)
                  : marker.width;

              return new RectangleMarker(
                `${className} fragment-full-line`,
                marker.left,
                marker.top,
                fullLineWidth,
                marker.height,
              );
            });
          }

          if (!isContextual || generatedMarkers.length <= 1) {
            return generatedMarkers;
          }

          // Combine multi-line pieces into a single outer box to avoid inner lines.
          let minLeft = Infinity;
          let minTop = Infinity;
          let maxRight = -Infinity;
          let maxBottom = -Infinity;

          for (const marker of generatedMarkers) {
            minLeft = Math.min(minLeft, marker.left);
            minTop = Math.min(minTop, marker.top);
            maxRight = Math.max(maxRight, marker.left + (marker.width ?? 0));
            maxBottom = Math.max(maxBottom, marker.top + marker.height);
          }

          return [
            new RectangleMarker(className, minLeft, minTop, maxRight - minLeft, maxBottom - minTop),
          ];
        },
      );
    },
  });
}
