import { Decoration, EditorView } from "@codemirror/view";
import type { Extension } from "@codemirror/state";
import type { FragmentDecoration } from "../model/FragmentDecoration";
import type { TextContent } from "../../domain/model/representation/content/TextContent";

/** Marks the text ranges belonging to the supplied fragments. */
export function fragmentDecorationExtension(
  content: TextContent,
  fragmentDecoration: FragmentDecoration,
): Extension {
  const mark = Decoration.mark({ class: fragmentDecoration.className });
  const decorations = content.fragmentMappings
    .filter((mapping) => fragmentDecoration.fragmentIds.has(mapping.fragmentId))
    .flatMap((mapping) =>
      mapping.ranges.map((range) => mark.range(range.startOffset, range.endOffset + 1)),
    );
  return EditorView.decorations.of(Decoration.set(decorations, true));
}
