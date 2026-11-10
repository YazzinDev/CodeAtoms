import { Text } from "@codemirror/state";
import type { FragmentTextMapping } from "../../../domain/model/representation/content/FragmentTextMapping";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";

/** Resolves line-only fragments to editor positions for scrolling and text navigation. */
export function resolveFragmentNavigationMappings(
  content: TextContent,
): readonly FragmentTextMapping[] {
  // Text-only content already has all navigation targets.
  if (content.lineNumberMappings.length === 0) {
    return content.fragmentTextMappings;
  }
  const fragmentTextMappings = [...content.fragmentTextMappings];
  const mappedFragmentIds = new Set(
    fragmentTextMappings.map((fragmentMapping) => fragmentMapping.fragmentId),
  );
  const documentText = Text.of(content.text.split("\n"));

  for (const fragmentLineNumberMapping of content.lineNumberMappings) {
    const { fragmentId, lineNumber } = fragmentLineNumberMapping;
    // Existing text ranges retain their exact navigation targets.
    if (mappedFragmentIds.has(fragmentId) || lineNumber < 1 || lineNumber > documentText.lines) {
      continue;
    }
    const documentLine = documentText.line(lineNumber);
    // Empty lines have no selectable characters, but their position can still be scrolled to.
    fragmentTextMappings.push({
      fragmentId,
      ranges: [
        {
          startOffset: documentLine.from,
          endOffset: Math.max(documentLine.from, documentLine.to - 1),
        },
      ],
    });
  }
  return fragmentTextMappings;
}
