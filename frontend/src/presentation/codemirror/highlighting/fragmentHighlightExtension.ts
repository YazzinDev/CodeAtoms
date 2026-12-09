import {
  DocInput,
  language,
  syntaxTree,
  syntaxTreeAvailable,
  type Language,
} from "@codemirror/language";
import type {
  EditorState,
  Extension,
  Range,
  SelectionRange,
  StateEffectType,
  Transaction,
  Text,
} from "@codemirror/state";
import { EditorSelection, RangeSet, StateEffect, StateField } from "@codemirror/state";
import type { DecorationSet, GutterMarker, ViewUpdate } from "@codemirror/view";
import { Decoration, EditorView, layer, lineNumberMarkers } from "@codemirror/view";
import { highlightTree, tagHighlighter, tags } from "@lezer/highlight";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { TextRange } from "../../../domain/model/representation/content/TextRange";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import {
  buildFragmentHighlightBoxes,
  type CommentRangesByLine,
  type FragmentHighlightBox,
} from "./fragmentHighlightBoxes";
import { drawFragmentHighlightBoxes } from "./fragmentHighlightMarkers";
import { LineNumberMarker } from "./LineNumberMarker";

// --- Types ---

export interface FragmentHighlights {
  readonly selectedDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly selectedContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly previewDirectFragmentIds: ReadonlySet<FragmentId>;
  readonly previewContextualFragmentIds: ReadonlySet<FragmentId>;
  readonly keyboardPreviewFragmentId: FragmentId | null;
  readonly hoveredFragmentId?: FragmentId | null;
}

type HighlightState = Readonly<{
  selectedDirectBoxes: readonly FragmentHighlightBox[];
  selectedContextualBoxes: readonly FragmentHighlightBox[];
  previewDirectBoxes: readonly FragmentHighlightBox[];
  previewContextualBoxes: readonly FragmentHighlightBox[];
  navigationBoxes: readonly FragmentHighlightBox[];
  hoverLinkDecorations: DecorationSet;
  lineNumberHighlights: RangeSet<GutterMarker>;
}>;

type FragmentRanges = ReadonlyMap<FragmentId, readonly SelectionRange[]>;

interface FragmentHighlightMappings {
  readonly fragmentTextMappings: FragmentRanges;
  readonly fragmentLineNumberMapping: ReadonlyMap<FragmentId, number>;
}

// --- Configuration ---

const directTextMark = Decoration.mark({ class: "fragment-direct-text" });
const hoverLinkMark = Decoration.mark({ class: "cm-fragment-hovered-link" });
const hoverUnderlineMark = Decoration.mark({ class: "cm-fragment-hover-underline" });
const commentHighlighter = tagHighlighter([{ tag: tags.comment, class: "comment" }]);
const emptyCommentRanges: CommentRangesByLine = new Map();
const commentRangesByDocument = new WeakMap<
  Text,
  { language: Language; ranges: CommentRangesByLine }
>();

type HighlightBoxKey = keyof Omit<
  HighlightState,
  "hoverLinkDecorations" | "lineNumberHighlights" | "navigationBoxes"
>;

/** Maps each highlight layer to its CSS class. Order = draw priority (earlier = on top). */
const LAYER_CONFIG: readonly {
  boxKey: HighlightBoxKey;
  className: string;
}[] = [
  { boxKey: "selectedDirectBoxes", className: "fragment-highlight" },
  { boxKey: "selectedContextualBoxes", className: "fragment-contextual" },
  { boxKey: "previewDirectBoxes", className: "fragment-preview" },
  { boxKey: "previewContextualBoxes", className: "fragment-preview-contextual" },
];

const EMPTY_HIGHLIGHT_STATE: HighlightState = {
  selectedDirectBoxes: [],
  selectedContextualBoxes: [],
  previewDirectBoxes: [],
  previewContextualBoxes: [],
  navigationBoxes: [],
  hoverLinkDecorations: Decoration.none,
  lineNumberHighlights: RangeSet.empty,
};

export const setFragmentHighlights: StateEffectType<FragmentHighlights> =
  StateEffect.define<FragmentHighlights>();

// --- Main Extension ---

/**
 * Highlights selected and previewed text and line numbers, and decorates hovered text.
 * Selection layers draw above preview layers, all behind text.
 * Keyboard outlines use the navigated fragment's own text ranges.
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
          transaction.state,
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
        ...LAYER_CONFIG.map(({ boxKey, className }) =>
          createHighlightLayer(highlightState, boxKey, className),
        ),
        createNavigationLayer(highlightState),

        EditorView.decorations.from(
          highlightState,
          (state: HighlightState): DecorationSet => state.hoverLinkDecorations,
        ),

        // Match foreground contrast to the same ranges as the selection boxes.
        EditorView.decorations.from(highlightState, ({ selectedDirectBoxes }) =>
          Decoration.set(selectedDirectBoxes.map((box) => directTextMark.range(box.from, box.to))),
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

/** Indexes the editor language's comment ranges by line for boxes and hover underlines. */
function readCommentRangesByLine(state: EditorState): CommentRangesByLine {
  const activeLanguage = state.facet(language);
  if (!activeLanguage) {
    return emptyCommentRanges;
  }

  const document = state.doc;
  const cached = commentRangesByDocument.get(document);
  if (cached?.language === activeLanguage) {
    return cached.ranges;
  }

  // Use a complete parse so comment handling never depends on which lines are visible.
  const fullTree = syntaxTreeAvailable(state)
    ? syntaxTree(state)
    : activeLanguage.parser.parse(new DocInput(document));
  const commentsByLine = new Map<number, SelectionRange[]>();
  highlightTree(fullTree, commentHighlighter, (from, to) => {
    const firstLine = document.lineAt(from).number;
    const lastLine = document.lineAt(to - 1).number;
    for (let lineNumber = firstLine; lineNumber <= lastLine; lineNumber++) {
      const line = document.line(lineNumber);
      const comments = commentsByLine.get(lineNumber) ?? [];
      comments.push(EditorSelection.range(Math.max(line.from, from), Math.min(line.to, to)));
      commentsByLine.set(lineNumber, comments);
    }
  });
  commentRangesByDocument.set(document, { language: activeLanguage, ranges: commentsByLine });
  return commentsByLine;
}

// --- State Resolution ---

/** Builds highlight and navigation boxes, line numbers and hover decorations from fragment IDs. */
function buildHighlightState(
  rangesByFragmentId: FragmentRanges,
  fragmentLineNumberMapping: ReadonlyMap<FragmentId, number>,
  highlights: FragmentHighlights,
  editorState: EditorState,
): HighlightState {
  const documentText = editorState.doc;
  const boxesForFragments = (
    fragmentIds: Iterable<FragmentId>,
  ): readonly FragmentHighlightBox[] => {
    const collectedRanges = [...fragmentIds].flatMap(
      (fragmentId) => rangesByFragmentId.get(fragmentId) ?? [],
    );
    // Empty layers do not need to parse or measure the document.
    if (collectedRanges.length === 0) {
      return [];
    }

    // CodeMirror sorts the ranges and merges overlaps before grouping them into boxes.
    const ranges = EditorSelection.create(collectedRanges).ranges;
    // Comment ranges let a line join a shared box when all its code is selected
    // and only a trailing comment falls outside the selection.
    return buildFragmentHighlightBoxes(documentText, ranges, readCommentRangesByLine(editorState));
  };
  // Keyboard navigation and pointer hover decorate the current fragment's own text.
  // Because fragment IDs are specific to each representation, other panels
  // find no entry in their lookup map and receive an empty range list.
  const hoveredFragmentId = highlights.keyboardPreviewFragmentId ?? highlights.hoveredFragmentId;
  const hoveredCharacterRanges: readonly SelectionRange[] = hoveredFragmentId
    ? (rangesByFragmentId.get(hoveredFragmentId) ?? [])
    : [];

  return {
    selectedDirectBoxes: boxesForFragments(
      highlights.selectedDirectFragmentIds,
    ),
    selectedContextualBoxes: boxesForFragments(
      highlights.selectedContextualFragmentIds,
    ),
    previewDirectBoxes: boxesForFragments(
      highlights.previewDirectFragmentIds,
    ),
    previewContextualBoxes: boxesForFragments(
      highlights.previewContextualFragmentIds,
    ),
    navigationBoxes: boxesForFragments(
      highlights.keyboardPreviewFragmentId === null ? [] : [highlights.keyboardPreviewFragmentId],
    ),
    hoverLinkDecorations: buildHoverLinkDecorations(hoveredCharacterRanges, editorState),
    lineNumberHighlights: buildLineNumberHighlights(
      fragmentLineNumberMapping,
      highlights,
      documentText,
    ),
  };
}

/**
 * Applies a link cursor to the full hovered fragment.
 * Underlines its code spans, skipping comments and trimming whitespace at each span's edges.
 */
function buildHoverLinkDecorations(
  hoveredCharacterRanges: readonly SelectionRange[],
  editorState: EditorState,
): DecorationSet {
  if (hoveredCharacterRanges.length === 0) {
    return Decoration.none;
  }

  const documentText = editorState.doc;
  const commentsByLine = readCommentRangesByLine(editorState);
  const hoverLinkDecorations: Range<Decoration>[] = [];

  for (const characterRange of hoveredCharacterRanges) {
    const { from, to } = characterRange;
    hoverLinkDecorations.push(hoverLinkMark.range(from, to));
    let codeStart = from;

    for (const comment of commentsWithinRange(documentText, commentsByLine, characterRange)) {
      appendHoverUnderlines(hoverLinkDecorations, documentText, codeStart, comment.from);
      codeStart = comment.to;
    }
    appendHoverUnderlines(hoverLinkDecorations, documentText, codeStart, to);
  }

  return Decoration.set(hoverLinkDecorations, true);
}

/** Yields the comment portions inside the hovered text in document order. */
function* commentsWithinRange(
  document: Text,
  commentsByLine: CommentRangesByLine,
  { from, to }: SelectionRange,
): Iterable<SelectionRange> {
  if (commentsByLine.size === 0 || from >= to) {
    return;
  }

  const firstLine = document.lineAt(from).number;
  const lastLine = document.lineAt(to - 1).number;
  for (let lineNumber = firstLine; lineNumber <= lastLine; lineNumber++) {
    for (const comment of commentsByLine.get(lineNumber) ?? []) {
      const start = Math.max(from, comment.from);
      const end = Math.min(to, comment.to);
      if (start < end) {
        yield EditorSelection.range(start, end);
      }
    }
  }
}

/** Trims each underline to the first and last non-whitespace characters on its line. */
function appendHoverUnderlines(
  decorations: Range<Decoration>[],
  documentText: Text,
  from: number,
  to: number,
): void {
  // The fragment can start or end inside a comment, leaving no code at that edge.
  if (from >= to) {
    return;
  }
  for (const lineTextMatch of documentText.sliceString(from, to).matchAll(/\S(?:[^\n]*\S)?/g)) {
    const underlineStart = from + lineTextMatch.index;
    decorations.push(
      hoverUnderlineMark.range(underlineStart, underlineStart + lineTextMatch[0].length),
    );
  }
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

// --- Layer Rendering ---

/** Draws the navigated fragment with the same box measurements as fragment highlights. */
function createNavigationLayer(highlightState: StateField<HighlightState>): Extension {
  return layer({
    above: true,
    class: "fragment-navigation-layer",
    update: (update: ViewUpdate): boolean => {
      const previous = update.startState.field(highlightState);
      const current = update.state.field(highlightState);
      return update.viewportChanged || previous.navigationBoxes !== current.navigationBoxes;
    },
    markers(view) {
      const current = view.state.field(highlightState);
      return drawFragmentHighlightBoxes(
        view,
        "fragment-navigation-target",
        current.navigationBoxes,
      );
    },
  });
}

/** Creates a behind-text layer for one highlight style. */
function createHighlightLayer(
  highlightState: StateField<HighlightState>,
  boxKey: HighlightBoxKey,
  className: string,
): Extension {
  return layer({
    above: false,
    class: `${className}-layer`,
    // Measure again when the viewport changes so clipped blocks follow the visible lines.
    update: (update: ViewUpdate): boolean =>
      update.viewportChanged ||
      update.startState.field(highlightState)[boxKey] !==
        update.state.field(highlightState)[boxKey],
    markers: (view) =>
      drawFragmentHighlightBoxes(view, className, view.state.field(highlightState)[boxKey]),
  });
}
