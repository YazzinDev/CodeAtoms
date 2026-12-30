import type { Line, SelectionRange, Text } from "@codemirror/state";
import { EditorSelection } from "@codemirror/state";

export type CommentRangesByLine = ReadonlyMap<number, readonly SelectionRange[]>;

export interface CompleteLineHighlightBox {
  readonly kind: "complete-lines";
  readonly from: number;
  readonly to: number;
  readonly lastLineStart: number;
  readonly lineTexts: readonly HighlightLineText[];
}

interface HighlightLineText {
  readonly from: number;
  readonly to: number;
  readonly text: string;
  readonly firstCodeOffset: number;
}

export interface PartialLineHighlightBox {
  readonly kind: "partial-line";
  readonly from: number;
  readonly to: number;
}

export type FragmentHighlightBox = CompleteLineHighlightBox | PartialLineHighlightBox;

interface SelectedLine {
  readonly line: Line;
  readonly ranges: readonly SelectionRange[];
}

interface CompleteSelectedLine {
  readonly line: Line;
  readonly codeText: string;
}

/**
 * Groups lines whose code is fully selected, including any comment-only lines between them.
 * On partially selected lines, each selected span gets its own box.
 */
export function buildFragmentHighlightBoxes(
  document: Text,
  ranges: readonly SelectionRange[],
  commentsByLine: CommentRangesByLine,
): readonly FragmentHighlightBox[] {
  const boxes: FragmentHighlightBox[] = [];
  let completeLines: CompleteSelectedLine[] = [];

  for (const { line, ranges: lineRanges } of splitRangesByLine(document, ranges)) {
    const comments = commentsByLine.get(line.number);
    const codeText = comments ? maskCommentText(line, comments) : line.text;
    // Comment-only rows can lie inside a block but never define its outer bounds.
    if (comments && !/\S/.test(codeText)) {
      continue;
    }
    const coversLine = coversNonWhitespace(codeText, line.from, lineRanges);
    const previousLine = completeLines.at(-1)?.line;
    // A gap can contain comments, but a blank or unselected code row separates blocks.
    if (
      previousLine &&
      (!coversLine || !onlyCommentLinesBetween(document, previousLine, line, commentsByLine))
    ) {
      appendCompleteLineBox(boxes, completeLines);
      completeLines = [];
    }
    if (coversLine) {
      completeLines.push({ line, codeText });
      continue;
    }
    appendPartialLineBoxes(boxes, line, codeText, lineRanges);
  }

  appendCompleteLineBox(boxes, completeLines);
  return boxes;
}

/** Keeps one box per selected span that contains code after trimming. */
function appendPartialLineBoxes(
  boxes: FragmentHighlightBox[],
  line: Line,
  codeText: string,
  ranges: readonly SelectionRange[],
): void {
  for (const range of ranges) {
    const box = trimPartialLineBox(line, codeText, range);
    if (box) {
      boxes.push(box);
    }
  }
}

function appendCompleteLineBox(
  boxes: FragmentHighlightBox[],
  lines: readonly CompleteSelectedLine[],
): void {
  const firstLine = lines[0]?.line;
  const lastLine = lines.at(-1)?.line;
  const lineTexts = lines.flatMap(({ line, codeText }): HighlightLineText[] => {
    const codeEnd = codeText.trimEnd().length;
    if (codeEnd === 0) {
      return [];
    }
    // Preserve the actual text before the last code character for measuring tabs and glyph widths.
    const firstCodeOffset = codeText.length - codeText.trimStart().length;
    return [
      {
        from: line.from + firstCodeOffset,
        to: line.from + codeEnd,
        text: line.text.slice(0, codeEnd),
        firstCodeOffset,
      },
    ];
  });
  if (firstLine && lastLine && lineTexts.length > 0) {
    boxes.push({
      kind: "complete-lines",
      from: firstLine.from,
      to: lastLine.to,
      lastLineStart: lastLine.from,
      lineTexts,
    });
  }
}

function onlyCommentLinesBetween(
  document: Text,
  previousLine: Line,
  line: Line,
  commentsByLine: CommentRangesByLine,
): boolean {
  for (let lineNumber = previousLine.number + 1; lineNumber < line.number; lineNumber++) {
    const comments = commentsByLine.get(lineNumber);
    if (!comments || /\S/.test(maskCommentText(document.line(lineNumber), comments))) {
      return false;
    }
  }
  return true;
}

/** Replaces comments with spaces so code keeps its original offsets during grouping. */
function maskCommentText(line: Line, comments: readonly SelectionRange[]): string {
  let text = line.text;
  for (const comment of comments) {
    const start = comment.from - line.from;
    const end = comment.to - line.from;
    text = text.slice(0, start) + " ".repeat(end - start) + text.slice(end);
  }
  return text;
}

/** Input ranges are in document order and overlap has already been resolved. */
function* splitRangesByLine(
  document: Text,
  ranges: readonly SelectionRange[],
): Iterable<SelectedLine> {
  let currentLine: Line | undefined;
  let lineRanges: SelectionRange[] = [];

  for (const { line, range } of selectedLines(document, ranges)) {
    // Several disjoint ranges on one line contribute to the same selection.
    if (currentLine && currentLine.number !== line.number) {
      yield { line: currentLine, ranges: lineRanges };
      lineRanges = [];
    }
    currentLine = line;
    appendLineRange(lineRanges, line, range);
  }

  if (currentLine) {
    yield { line: currentLine, ranges: lineRanges };
  }
}

/** Visits the lines touched by each range in document order. */
function* selectedLines(document: Text, ranges: readonly SelectionRange[]) {
  for (const range of ranges) {
    let line = document.lineAt(range.from);
    // A range ending at the start of this line does not include it.
    if (line.from >= range.to) {
      continue;
    }
    yield { line, range };

    // CodeMirror counts the line break as one character. The end of the range is exclusive.
    while (line.number < document.lines && line.to + 1 < range.to) {
      line = document.line(line.number + 1);
      yield { line, range };
    }
  }
}

/** Joins spans only where their selected text touches. */
function appendLineRange(lineRanges: SelectionRange[], line: Line, range: SelectionRange): void {
  const from = Math.max(line.from, range.from);
  const to = Math.min(line.to, range.to);
  if (from >= to) {
    return;
  }

  const previous = lineRanges.at(-1);
  // Separate mappings can provide consecutive characters in the same text span.
  if (previous?.to === from) {
    lineRanges[lineRanges.length - 1] = EditorSelection.range(previous.from, to);
  } else {
    lineRanges.push(EditorSelection.range(from, to));
  }
}

function trimPartialLineBox(
  line: Line,
  codeText: string,
  range: SelectionRange,
): PartialLineHighlightBox | null {
  const selectedText = codeText.slice(range.from - line.from, range.to - line.from);
  const trimmedText = selectedText.trim();
  if (!trimmedText) {
    return null;
  }
  const from = range.from + selectedText.length - selectedText.trimStart().length;
  return { kind: "partial-line", from, to: from + trimmedText.length };
}

function coversNonWhitespace(
  codeText: string,
  lineStart: number,
  ranges: readonly SelectionRange[],
): boolean {
  let previousEnd = 0;
  for (const range of ranges) {
    if (/\S/.test(codeText.slice(previousEnd, range.from - lineStart))) {
      return false;
    }
    previousEnd = range.to - lineStart;
  }
  return !/\S/.test(codeText.slice(previousEnd));
}
