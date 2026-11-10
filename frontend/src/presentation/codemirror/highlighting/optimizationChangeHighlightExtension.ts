import { layer, RectangleMarker } from "@codemirror/view";
import { EditorSelection, Prec, Text } from "@codemirror/state";
import type { Extension, SelectionRange } from "@codemirror/state";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";

/** Draws translucent optimization colors over fragment backgrounds and below the code text. */
export function optimizationChangeHighlightExtension(
  textContent: TextContent,
  optimizationChangeHighlight: OptimizationChangeHighlight,
): Extension {
  const documentText = Text.of(textContent.text.split("\n"));
  const optimizationChangeTextRanges = textContent.fragmentTextMappings
    .filter((fragmentMapping) =>
      optimizationChangeHighlight.changedFragmentIds.has(fragmentMapping.fragmentId),
    )
    .flatMap((fragmentMapping) =>
      // Fragment ends are inclusive, while CodeMirror excludes the last offset.
      fragmentMapping.ranges.map((textRange) =>
        EditorSelection.range(textRange.startOffset, textRange.endOffset + 1),
      ),
    );
  const mergedOptimizationChangeTextRanges =
    optimizationChangeTextRanges.length > 0
      ? EditorSelection.create(optimizationChangeTextRanges).ranges
      : [];
  const optimizationChangeLineRanges = mergedOptimizationChangeTextRanges.flatMap(
    (optimizationChangeTextRange) =>
      splitOptimizationChangeRangeByLine(documentText, optimizationChangeTextRange),
  );

  // Higher-precedence background layers blend over the selection and hover colors.
  return Prec.highest(
    layer({
      above: false,
      class: "optimization-change-layer",
      // Switching optimization steps recreates this layer. Hover only updates the selection layers.
      update: () => false,
      markers: (editorView): readonly RectangleMarker[] =>
        optimizationChangeLineRanges.flatMap((optimizationChangeLineRange) =>
          RectangleMarker.forRange(
            editorView,
            optimizationChangeHighlight.className,
            optimizationChangeLineRange,
          ),
        ),
    }),
  );
}

/** Separate line ranges keep change colors on text instead of filling unused line space. */
function splitOptimizationChangeRangeByLine(
  documentText: Text,
  optimizationChangeTextRange: SelectionRange,
): SelectionRange[] {
  const startingLine = documentText.lineAt(optimizationChangeTextRange.from);
  const endingLine = documentText.lineAt(optimizationChangeTextRange.to - 1);
  const optimizationChangeLineRanges: SelectionRange[] = [];

  for (let lineNumber = startingLine.number; lineNumber <= endingLine.number; lineNumber++) {
    const documentLine = documentText.line(lineNumber);
    // Intersect the fragment with each line so partial first and last lines keep their bounds.
    const startOffset = Math.max(optimizationChangeTextRange.from, documentLine.from);
    const endOffset = Math.min(optimizationChangeTextRange.to, documentLine.to);
    // Empty lines contain no changed characters and must not produce cursor-shaped markers.
    if (startOffset < endOffset) {
      optimizationChangeLineRanges.push(EditorSelection.range(startOffset, endOffset));
    }
  }

  return optimizationChangeLineRanges;
}
