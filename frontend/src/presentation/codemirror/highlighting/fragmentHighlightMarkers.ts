import { countColumn, EditorSelection, type Line } from "@codemirror/state";
import { Direction, RectangleMarker } from "@codemirror/view";
import type { EditorView } from "@codemirror/view";
import type { CompleteLineHighlightBox, FragmentHighlightBox } from "./fragmentHighlightBoxes";

const HORIZONTAL_PADDING_PX = 3;
// Leave a pixel between separate boxes that end and start on neighboring lines.
const BLOCK_VERTICAL_INSET_PX = 0.5;

interface TextMetrics {
  readonly font: string;
  readonly characterWidth: number;
  readonly tabSize: number;
  readonly scale: number;
}

interface HorizontalBounds {
  readonly left: number;
  readonly right: number;
}

interface MeasuredBlock {
  readonly metrics: TextMetrics;
  readonly bounds: HorizontalBounds;
}

// Block width depends on document text and the font, so scrolling can reuse it.
const measuredBlocks = new WeakMap<CompleteLineHighlightBox, MeasuredBlock>();

/** Measures and draws the boxes that intersect the CodeMirror viewport. */
export function drawFragmentHighlightBoxes(
  view: EditorView,
  className: string,
  boxes: readonly FragmentHighlightBox[],
): readonly RectangleMarker[] {
  const { from: viewportStart, to: viewportEnd } = view.viewport;
  let blockLayout: BlockLayout | undefined;
  const markers: RectangleMarker[] = [];

  for (const box of boxes) {
    // CodeMirror only renders the lines inside its viewport.
    if (box.from > viewportEnd || box.to < viewportStart) {
      continue;
    }
    if (box.kind === "complete-lines" && box.lastLineStart !== box.from) {
      blockLayout ??= readBlockLayout(view);
      markers.push(drawBlock(view, className, box, blockLayout));
    } else {
      markers.push(...drawTextSpan(view, className, box));
    }
  }

  return markers;
}

function drawTextSpan(
  view: EditorView,
  className: string,
  box: FragmentHighlightBox,
): readonly RectangleMarker[] {
  const line = view.state.doc.lineAt(box.from);
  const from =
    box.kind === "complete-lines" ? line.from + box.lineTexts[0].firstCodeOffset : box.from;
  const to = box.kind === "complete-lines" ? line.from + box.lineTexts[0].text.length : box.to;
  const range = EditorSelection.range(from, to);
  const textMarkers = RectangleMarker.forRange(view, className, range);
  if (textMarkers.length === 0) {
    return textMarkers;
  }

  // Mixed-direction spans rely on CodeMirror's individual visual pieces for exact bounds.
  const bidiSpans = view.bidiSpans(line);
  if (bidiSpans.length !== 1) {
    return textMarkers;
  }

  const before = paddingAtTextEdge(view, line, from, -1);
  const after = paddingAtTextEdge(view, line, to, 1);
  const isLeftToRight = bidiSpans[0].dir === Direction.LTR;
  const leftPadding = isLeftToRight ? before : after;
  const rightPadding = isLeftToRight ? after : before;

  return textMarkers.map(
    ({ left, top, width, height }) =>
      new RectangleMarker(
        className,
        left - leftPadding,
        top,
        (width ?? 0) + leftPadding + rightPadding,
        height,
      ),
  );
}

function paddingAtTextEdge(view: EditorView, line: Line, offset: number, side: -1 | 1): number {
  const neighboringOffset = offset + side;
  const padding = HORIZONTAL_PADDING_PX * view.scaleX;
  if (neighboringOffset < line.from || neighboringOffset > line.to) {
    return padding;
  }

  const neighboringCharacter = line.text.charAt(Math.min(offset, neighboringOffset) - line.from);
  // Keep the fill off adjacent unselected text, even beside a narrow space.
  if (/\S/.test(neighboringCharacter)) {
    return 0;
  }
  const textSide = side === -1 ? 1 : -1;
  const edge = view.coordsAtPos(offset, textSide);
  const whitespaceEdge = view.coordsAtPos(neighboringOffset, textSide);
  return edge && whitespaceEdge ? Math.min(padding, Math.abs(edge.left - whitespaceEdge.left)) : 0;
}

interface BlockLayout {
  readonly textOrigin: number;
  readonly documentTop: number;
  readonly metrics: TextMetrics;
}

function readBlockLayout(view: EditorView): BlockLayout {
  const viewportRect = view.scrollDOM.getBoundingClientRect();
  const contentRect = view.contentDOM.getBoundingClientRect();
  const window = view.dom.ownerDocument.defaultView!;
  const lineStyle = window.getComputedStyle(
    view.contentDOM.querySelector(".cm-line") ?? view.contentDOM,
  );
  const linePadding = Number.parseFloat(lineStyle.paddingLeft) || 0;

  // The layer origin is the unscrolled scroller corner, like RectangleMarker.forRange.
  return {
    textOrigin:
      contentRect.left -
      viewportRect.left +
      (view.scrollDOM.scrollLeft + linePadding) * view.scaleX,
    documentTop: view.documentTop - viewportRect.top + view.scrollDOM.scrollTop * view.scaleY,
    metrics: {
      font: `${lineStyle.fontSize} ${lineStyle.fontFamily}`,
      characterWidth: view.defaultCharacterWidth,
      tabSize: view.state.tabSize,
      scale: view.scaleX,
    },
  };
}

function drawBlock(
  view: EditorView,
  className: string,
  box: CompleteLineHighlightBox,
  layout: BlockLayout,
): RectangleMarker {
  const firstVisibleLine = view.lineBlockAt(Math.max(box.from, view.viewport.from));
  const lastVisibleLine = view.lineBlockAt(Math.min(box.lastLineStart, view.viewport.to));
  const inset = BLOCK_VERTICAL_INSET_PX * view.scaleY;
  const padding = HORIZONTAL_PADDING_PX * view.scaleX;
  const { left, right } = measureBlock(view, box, layout.metrics);

  return new RectangleMarker(
    className,
    layout.textOrigin + left - padding,
    layout.documentTop + firstVisibleLine.top + inset,
    right - left + 2 * padding,
    lastVisibleLine.bottom - firstVisibleLine.top - 2 * inset,
  );
}

function measureBlock(
  view: EditorView,
  box: CompleteLineHighlightBox,
  metrics: TextMetrics,
): HorizontalBounds {
  const previous = measuredBlocks.get(box);
  if (
    previous?.metrics.characterWidth === metrics.characterWidth &&
    previous.metrics.font === metrics.font &&
    previous.metrics.tabSize === metrics.tabSize &&
    previous.metrics.scale === metrics.scale
  ) {
    return previous.bounds;
  }

  let left = Infinity;
  let right = 0;
  let canvas: CanvasRenderingContext2D | null = null;
  for (const { text, firstCodeOffset } of box.lineTexts) {
    // The code font has fixed-width ASCII glyphs. Fallback glyphs can have different advances.
    if (/[^\t -~]/.test(text)) {
      canvas ??= view.dom.ownerDocument.createElement("canvas").getContext("2d");
    }
    left = Math.min(left, measureLinePrefix(text, firstCodeOffset, metrics, canvas));
    right = Math.max(right, measureLinePrefix(text, text.length, metrics, canvas));
  }

  const bounds = { left, right };
  measuredBlocks.set(box, { metrics, bounds });
  return bounds;
}

function measureLinePrefix(
  text: string,
  end: number,
  metrics: TextMetrics,
  canvas: CanvasRenderingContext2D | null,
): number {
  const prefix = text.slice(0, end);
  if (!canvas || !/[^\t -~]/.test(prefix)) {
    return countColumn(prefix, metrics.tabSize) * metrics.characterWidth;
  }

  canvas.font = metrics.font;
  const tabWidth = metrics.tabSize * canvas.measureText(" ").width;
  const [first, ...rest] = prefix.split("\t");
  let width = canvas.measureText(first).width;
  for (const segment of rest) {
    width += tabWidth - (width % tabWidth) + canvas.measureText(segment).width;
  }
  return width * metrics.scale;
}
