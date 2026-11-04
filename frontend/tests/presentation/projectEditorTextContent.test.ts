import { EditorState } from "@codemirror/state";
import { expect, it } from "vitest";
import type { TextContent } from "../../src/domain/model/representation/content/TextContent";
import { projectEditorTextContent } from "../../src/presentation/codemirror/content/projectEditorTextContent";
import { FragmentRangeIndex } from "../../src/presentation/codemirror/content/FragmentRangeIndex";
import {
  fragmentHighlightExtension,
  setFragmentHighlights,
} from "../../src/presentation/codemirror/highlighting/fragmentHighlightExtension";

it("keeps CRLF source fragments aligned for editor selection and highlighting", () => {
  const sourceText = "class Main {\r\n  function void main() {\r\n    return;\r\n  }\r\n}\r\n";
  const sourceContent: TextContent = {
    text: sourceText,
    fragmentMappings: [
      { fragmentId: "class", ranges: [{ startOffset: 0, endOffset: sourceText.lastIndexOf("}") }] },
      {
        fragmentId: "return",
        ranges: [{ startOffset: sourceText.indexOf("return"), endOffset: sourceText.indexOf(";") }],
      },
    ],
  };
  const editorContent = projectEditorTextContent(sourceContent);
  const highlightField = fragmentHighlightExtension(editorContent);
  const editorState = EditorState.create({ doc: editorContent.text, extensions: [highlightField] });
  const highlightedState = editorState.update({
    effects: setFragmentHighlights.of({
      selectedDirectFragmentIds: new Set(["class"]),
      selectedContextualFragmentIds: new Set(),
      previewDirectFragmentIds: new Set(),
      previewContextualFragmentIds: new Set(),
    }),
  }).state;

  expect(editorState.doc.length).toBe(editorContent.text.length);
  expect(highlightedState.field(highlightField).selectedDirectRanges[0].to).toBe(
    editorContent.text.lastIndexOf("}") + 1,
  );
  const returnRange = editorContent.fragmentMappings[1].ranges[0];
  expect(editorContent.text.slice(returnRange.startOffset, returnRange.endOffset + 1)).toBe(
    "return;",
  );
  expect(
    new FragmentRangeIndex(editorContent).findMostSpecificFragmentIdAt(returnRange.startOffset),
  ).toBe("return");
  expect(sourceContent.text).toBe(sourceText);
});
