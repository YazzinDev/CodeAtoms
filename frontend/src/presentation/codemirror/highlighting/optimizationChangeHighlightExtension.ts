import { Prec, StateField, type EditorState, type Extension } from "@codemirror/state";
import { Decoration, EditorView, layer, type DecorationSet } from "@codemirror/view";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import type { FragmentHighlightBox } from "./fragmentHighlightBoxes";
import {
  drawFragmentHighlightBoxes,
  highlightFontObserver,
  highlightLayoutChanged,
} from "./fragmentHighlightMarkers";
import {
  indexFragmentTextRanges,
  resolveFragmentHighlightBoxes,
} from "./fragmentHighlightResolver";

/** Keeps one step's changes visible while selection and preview layers update independently. */
export function optimizationChangeHighlightExtension(
  content: TextContent,
  { changedFragmentIds, className }: OptimizationChangeHighlight,
): Extension {
  const rangesByFragmentId = indexFragmentTextRanges(content);
  const changedText = Decoration.mark({ class: className + "-text" });

  function resolveChanges(state: EditorState): readonly FragmentHighlightBox[] {
    // React can install the next step's extensions before replacing the editor document.
    if (state.doc.length !== content.text.length) {
      return [];
    }
    return resolveFragmentHighlightBoxes(state, rangesByFragmentId, changedFragmentIds);
  }

  function markChangedText(boxes: readonly FragmentHighlightBox[]): DecorationSet {
    // A block's document bounds also include indentation and trailing comments.
    const marks = boxes.flatMap((box) => {
      const spans = box.kind === "complete-lines" ? box.lineTexts : [box];
      return spans.map(({ from, to }) => changedText.range(from, to));
    });
    return Decoration.set(marks);
  }

  const changeBoxes = StateField.define<readonly FragmentHighlightBox[]>({
    create: resolveChanges,
    update: (boxes, transaction) =>
      transaction.docChanged ? resolveChanges(transaction.state) : boxes,
  });

  // Higher-precedence background layers blend over the selection and hover colors.
  return Prec.highest([
    highlightFontObserver,
    changeBoxes,
    EditorView.decorations.from(changeBoxes, markChangedText),
    layer({
      above: false,
      class: "optimization-change-layer",
      update: (update) => highlightLayoutChanged(update) || update.docChanged,
      markers: (view) => drawFragmentHighlightBoxes(view, className, view.state.field(changeBoxes)),
    }),
  ]);
}
