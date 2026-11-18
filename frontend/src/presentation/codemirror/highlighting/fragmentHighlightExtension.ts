import type {
  Extension,
  Range,
  SelectionRange,
  StateEffectType,
  Transaction,
  Text,
} from "@codemirror/state";
import { EditorSelection, RangeSet, StateEffect, StateField } from "@codemirror/state";
import type { DecorationSet, GutterMarker, ViewUpdate } from "@codemirror/view";
import {
  Decoration,
  EditorView,
  layer,
  lineNumberMarkers,
  RectangleMarker,
} from "@codemirror/view";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { TextRange } from "../../../domain/model/representation/content/TextRange";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import { LineNumberMarker } from "./LineNumberMarker";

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
  lineNumberHighlights: RangeSet<GutterMarker>;
}>;

type FragmentRanges = ReadonlyMap<FragmentId, readonly SelectionRange[]>;

interface FragmentHighlightMappings {
  readonly fragmentTextMappings: FragmentRanges;
  readonly fragmentLineNumberMapping: ReadonlyMap<FragmentId, number>;
}

// --- Configuration ---

const hoverLinkMark = Decoration.mark({ class: "cm-fragment-hovered-link" });
const hoverUnderlineMark = Decoration.mark({ class: "cm-fragment-hover-underline" });

type LayerRangeKey = keyof Omit<HighlightState, "hoverLinkDecorations" | "lineNumberHighlights">;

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
  lineNumberHighlights: RangeSet.empty,
};

export const setFragmentHighlights: StateEffectType<FragmentHighlights> =
  StateEffect.define<FragmentHighlights>();

// --- Main Extension ---

/**
 * Highlights selected and previewed text and line numbers, and decorates hovered text.
 * Selection layers draw above preview layers, all behind text.
 * Recreate when the representation's content changes.
 *
 * Returns a StateField, which is itself an Extension. It bundles
 * its own state logic with text layers, line number highlights and hover links.
 */
export function fragmentHighlightExtension(content: TextContent): StateField<HighlightState> {
  const { fragmentTextMappings, fragmentLineNumberMapping } = indexFragmentHighlightRanges(content);

  return StateField.define<HighlightState>({
    create: (): HighlightState => EMPTY_HIGHLIGHT_STATE,

    update(previous: HighlightState, transaction: Transaction): HighlightState {
      // Last highlight effect event in the transaction wins.
      const effect: StateEffect<FragmentHighlights> | undefined = transaction.effects.findLast(
        (e): e is StateEffect<FragmentHighlights> => e.is(setFragmentHighlights),
      );
      if (effect !== undefined) {
        // If there was at least one highlight StateEffect, rebuild state
        return buildHighlightState(
          fragmentTextMappings,
          fragmentLineNumberMapping,
          effect.value,
          transaction.state.doc,
        );
      }
      // No highlight effect -> preserve current state, skip redraw.
      return previous;
    },

    // Text layers, line numbers and hover links share one highlight state.
    // Layers persist for the editor's lifetime and redraw via their own update/markers callbacks.
    provide: (highlightState: StateField<HighlightState>): Extension[] => {
      return [
        // Draws selection and preview highlights behind the text.
        ...LAYER_CONFIG.map(({ rangeKey, className }) =>
          createHighlightLayer(highlightState, rangeKey, className),
        ),

        EditorView.decorations.from(
          highlightState,
          (state: HighlightState): DecorationSet => state.hoverLinkDecorations,
        ),

        // Highlights line numbers for selected and previewed fragments.
        lineNumberMarkers.from(highlightState, (state) => state.lineNumberHighlights),
      ];
    },
  });
}

// --- Range Indexing ---

/**
 * Indexes text ranges and line numbers by fragment ID for their respective highlights.
 * Domain uses inclusive ends, while CodeMirror uses exclusive ends: 3..5 → [3, 6).
 */
function indexFragmentHighlightRanges(content: TextContent): FragmentHighlightMappings {
  const fragmentTextMappings = new Map<FragmentId, SelectionRange[]>();
  const fragmentLineNumberMapping = new Map(
    content.lineNumberMappings.map((lineMapping) => [
      lineMapping.fragmentId,
      lineMapping.lineNumber,
    ]),
  );

  for (const fragmentMapping of content.fragmentTextMappings) {
    const existingRanges: SelectionRange[] =
      fragmentTextMappings.get(fragmentMapping.fragmentId) ?? [];
    const convertedRanges: SelectionRange[] = fragmentMapping.ranges.map(
      (textRange: TextRange): SelectionRange =>
        EditorSelection.range(textRange.startOffset, textRange.endOffset + 1),
    );
    existingRanges.push(...convertedRanges);
    fragmentTextMappings.set(fragmentMapping.fragmentId, existingRanges);
  }

  return { fragmentTextMappings, fragmentLineNumberMapping };
}

// --- State Resolution ---

/** Resolves the selected fragment IDs to text highlights, line numbers and hover links. */
function buildHighlightState(
  rangesByFragmentId: FragmentRanges,
  fragmentLineNumberMapping: ReadonlyMap<FragmentId, number>,
  highlights: FragmentHighlights,
  documentText: Text,
): HighlightState {
  const text = documentText.toString();
  // Check whether the hovered fragment belongs to this representation.
  // Because fragment IDs are specific to each representation, other panels
  // find no entry in their lookup map and receive an empty range list.
  const hoveredCharacterRanges: readonly SelectionRange[] = highlights.hoveredFragmentId
    ? (rangesByFragmentId.get(highlights.hoveredFragmentId) ?? [])
    : [];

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
    hoverLinkDecorations: buildHoverLinkDecorations(hoveredCharacterRanges, text),
    lineNumberHighlights: buildLineNumberHighlights(
      fragmentLineNumberMapping,
      highlights,
      documentText,
    ),
  };
}

/** Keeps the pointer over the whole hovered fragment and trims whitespace at each underline's edges. */
function buildHoverLinkDecorations(
  hoveredCharacterRanges: readonly SelectionRange[],
  documentText: string,
): DecorationSet {
  const hoverLinkDecorations: Range<Decoration>[] = [];

  for (const characterRange of hoveredCharacterRanges) {
    hoverLinkDecorations.push(hoverLinkMark.range(characterRange.from, characterRange.to));

    const fragmentText = documentText.slice(characterRange.from, characterRange.to);
    // Each match spans the first through the last non-whitespace character on one line.
    for (const lineTextMatch of fragmentText.matchAll(/\S(?:[^\n]*\S)?/g)) {
      // Match offsets are relative to the fragment slice.
      const underlineStart = characterRange.from + lineTextMatch.index;
      const underlineEnd = underlineStart + lineTextMatch[0].length;
      hoverLinkDecorations.push(hoverUnderlineMark.range(underlineStart, underlineEnd));
    }
  }

  return Decoration.set(hoverLinkDecorations, true);
}

/** Resolves selected and previewed fragments to line number highlights. */
function buildLineNumberHighlights(
  fragmentLineNumberMapping: ReadonlyMap<FragmentId, number>,
  highlights: FragmentHighlights,
  documentText: Text,
): RangeSet<GutterMarker> {
  // Later groups override earlier styles, so selection takes priority over previews.
  const highlightGroups: readonly [fragmentIds: ReadonlySet<FragmentId>, cssClass: string][] = [
    [highlights.previewContextualFragmentIds, "fragment-preview-contextual"],
    [highlights.previewDirectFragmentIds, "fragment-preview"],
    [highlights.selectedContextualFragmentIds, "fragment-contextual"],
    [highlights.selectedDirectFragmentIds, "fragment-highlight"],
  ];

  // Keep one highlight style per line.
  const cssClassByLineStart = new Map<number, string>();
  for (const [fragmentIds, cssClass] of highlightGroups) {
    for (const fragmentId of fragmentIds) {
      const lineNumber = fragmentLineNumberMapping.get(fragmentId);
      // Only existing document lines can receive a gutter marker.
      if (lineNumber !== undefined && lineNumber >= 1 && lineNumber <= documentText.lines) {
        cssClassByLineStart.set(documentText.line(lineNumber).from, cssClass);
      }
    }
  }

  // Create our styled gutter markers and attach each one to its line start.
  const lineNumberMarkerRanges: Range<LineNumberMarker>[] = [];
  for (const [lineStart, cssClass] of cssClassByLineStart) {
    const lineNumberMarker = new LineNumberMarker(cssClass);
    const lineNumberMarkerRange: Range<LineNumberMarker> = lineNumberMarker.range(lineStart);
    lineNumberMarkerRanges.push(lineNumberMarkerRange);
  }

  // CodeMirror needs the positioned markers sorted by document offset.
  return RangeSet.of(lineNumberMarkerRanges, true);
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
