import type { TextContent } from "../../../domain/model/representation/content/TextContent";

/** CodeMirror uses one position per line break. Keep its text and fragment offsets in that format. */
export function projectEditorTextContent(content: TextContent): TextContent {
  // LF documents already use the editor's positions and need no extra copy.
  if (!content.text.includes("\r")) {
    return content;
  }

  const editorOffsets = new Uint32Array(content.text.length + 1);
  let editorOffset = 0;
  for (let sourceOffset = 0; sourceOffset < content.text.length; sourceOffset++) {
    editorOffsets[sourceOffset] = editorOffset;
    const isCarriageReturnInPair =
      content.text[sourceOffset] === "\r" && content.text[sourceOffset + 1] === "\n";
    // CRLF becomes one newline, so its carriage return adds no editor position.
    if (!isCarriageReturnInPair) {
      editorOffset++;
    }
  }
  editorOffsets[content.text.length] = editorOffset;

  return {
    ...content,
    text: content.text.replace(/\r\n?/g, "\n"),
    fragmentTextMappings: content.fragmentTextMappings.map((fragmentMapping) => ({
      fragmentId: fragmentMapping.fragmentId,
      ranges: fragmentMapping.ranges.map((textRange) => ({
        startOffset: editorOffsets[textRange.startOffset],
        endOffset: editorOffsets[textRange.endOffset],
      })),
    })),
  };
}
