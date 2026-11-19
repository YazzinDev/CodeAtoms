import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import { StateEffect, StateField } from "@codemirror/state";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import type { TextRange } from "../../../domain/model/representation/content/TextRange";

/** Muting the complement keeps shared program offsets and machine addresses unchanged. */
export function resolveMutedTextRanges(
  content: TextContent,
  ownedFragments: ReadonlySet<FragmentId>,
): readonly TextRange[] {
  const ownedRanges = content.fragmentTextMappings
    .filter((fragmentMapping) => ownedFragments.has(fragmentMapping.fragmentId))
    .flatMap((fragmentMapping) => fragmentMapping.ranges)
    .toSorted((firstRange, secondRange) => firstRange.startOffset - secondRange.startOffset);
  const mutedRanges: TextRange[] = [];
  let nextOffset = 0;
  for (const ownedRange of ownedRanges) {
    // Only gaps between owned ranges are muted. Overlapping blocks stay readable.
    if (ownedRange.startOffset > nextOffset) {
      mutedRanges.push({ startOffset: nextOffset, endOffset: ownedRange.startOffset - 1 });
    }
    nextOffset = Math.max(nextOffset, ownedRange.endOffset + 1);
  }
  // Remaining OS or startup code stays visible in the full shared document.
  if (nextOffset < content.text.length) {
    mutedRanges.push({ startOffset: nextOffset, endOffset: content.text.length - 1 });
  }
  return mutedRanges;
}

/** Uses text color only, so selection highlights and fragment interactions remain available. */
export function buildSourceFileDecorations(
  content: TextContent,
  ownedFragments: ReadonlySet<FragmentId>,
): DecorationSet {
  const mutedText = Decoration.mark({ class: "cm-other-source-file" });
  return Decoration.set(
    resolveMutedTextRanges(content, ownedFragments).map((textRange) =>
      mutedText.range(textRange.startOffset, textRange.endOffset + 1),
    ),
    true,
  );
}

export const setSourceFileDecorations = StateEffect.define<DecorationSet>();

/** Changes the file shown in a shared document without rebuilding the editor's extensions. */
export const sourceFileFocusExtension = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (decorations, transaction) =>
    transaction.effects.findLast((effect) => effect.is(setSourceFileDecorations))?.value ??
    decorations,
  provide: (field) => EditorView.decorations.from(field),
});
