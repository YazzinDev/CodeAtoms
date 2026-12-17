import {
  DocInput,
  language,
  syntaxTree,
  syntaxTreeAvailable,
  type Language,
} from "@codemirror/language";
import {
  EditorSelection,
  type EditorState,
  type SelectionRange,
  type Text,
} from "@codemirror/state";
import { highlightTree, tagHighlighter, tags } from "@lezer/highlight";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { TextRange } from "../../../domain/model/representation/content/TextRange";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import {
  buildFragmentHighlightBoxes,
  type CommentRangesByLine,
  type FragmentHighlightBox,
} from "./fragmentHighlightBoxes";

export type FragmentRanges = ReadonlyMap<FragmentId, readonly SelectionRange[]>;

// Selection and optimization layers share the index of the same read-only representation.
const rangesByContent = new WeakMap<TextContent, FragmentRanges>();
const commentHighlighter = tagHighlighter([{ tag: tags.comment, class: "comment" }]);
const emptyCommentRanges: CommentRangesByLine = new Map();
const commentRangesByDocument = new WeakMap<
  Text,
  { language: Language; ranges: CommentRangesByLine }
>();

/** Converts inclusive fragment ends to CodeMirror's exclusive ends. */
export function indexFragmentTextRanges(content: TextContent): FragmentRanges {
  const cached = rangesByContent.get(content);
  if (cached) {
    return cached;
  }

  const fragmentTextMappings = new Map<FragmentId, SelectionRange[]>();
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

  rangesByContent.set(content, fragmentTextMappings);
  return fragmentTextMappings;
}

/** Resolves a group of fragments to non-overlapping boxes in the editor document. */
export function resolveFragmentHighlightBoxes(
  editorState: EditorState,
  rangesByFragmentId: FragmentRanges,
  fragmentIds: Iterable<FragmentId>,
): readonly FragmentHighlightBox[] {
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
  return buildFragmentHighlightBoxes(editorState.doc, ranges, readCommentRangesByLine(editorState));
}

/** Indexes the editor language's comment ranges by line for boxes and hover underlines. */
export function readCommentRangesByLine(state: EditorState): CommentRangesByLine {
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
