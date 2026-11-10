import { expect } from "vitest";
import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import { BinaryFragmentType } from "../../../src/domain/model/fragment/BinaryFragmentType";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import type { FragmentTextMapping } from "../../../src/domain/model/representation/content/FragmentTextMapping";

/** Checks that each text fragment has valid inclusive ranges contained by its parent. */
export function expectMappedTextFragments(trace: CompilationTrace): void {
  const indices = buildGraphIndices(trace);
  for (const representation of trace.representations) {
    // Tree representations have nodes instead of character ranges.
    if (!("text" in representation.content)) {
      continue;
    }
    const content = representation.content;
    expect(
      new Set(content.fragmentTextMappings.map((mapping) => mapping.fragmentId)),
      representation.id,
    ).toEqual(new Set(representation.fragments.map((fragment) => fragment.id)));
    const mappings = new Map(
      content.fragmentTextMappings.map((mapping) => [mapping.fragmentId, mapping.ranges]),
    );
    for (const mapping of content.fragmentTextMappings) {
      expectInclusiveRanges(mapping.fragmentId, mapping.ranges, content.text.length);
      const parentFragmentId = indices.parentByFragmentId.get(mapping.fragmentId);
      expectRangesWithinParent(mapping, parentFragmentId, mappings);
    }
  }
}

/** Each child range must fit inside one of its parent's disjoint inclusive ranges. */
function expectRangesWithinParent(
  mapping: FragmentTextMapping,
  parentFragmentId: string | undefined,
  mappings: Map<string, FragmentTextMapping["ranges"]>,
): void {
  if (!parentFragmentId) {
    return;
  }
  const parentRanges = mappings.get(parentFragmentId)!;
  expect(
    mapping.ranges.filter(
      (childRange) =>
        !parentRanges.some(
          (parentRange) =>
            parentRange.startOffset <= childRange.startOffset &&
            parentRange.endOffset >= childRange.endOffset,
        ),
    ),
    `${mapping.fragmentId} outside ${parentFragmentId}`,
  ).toEqual([]);
}

function expectInclusiveRanges(
  fragmentId: string,
  ranges: readonly { startOffset: number; endOffset: number }[],
  textLength: number,
): void {
  expect(ranges, fragmentId).not.toHaveLength(0);
  for (const textRange of ranges) {
    expect(textRange.startOffset, fragmentId).toBeGreaterThanOrEqual(0);
    expect(textRange.endOffset, fragmentId).toBeGreaterThanOrEqual(textRange.startOffset);
    expect(textRange.endOffset, fragmentId).toBeLessThan(textLength);
  }
}

/** Binary fields cover their word exactly once without gaps or overlap. */
export function expectBinaryFieldsPartitionWords(trace: CompilationTrace): void {
  const indices = buildGraphIndices(trace);
  for (const representation of trace.representations) {
    if (!("text" in representation.content)) {
      continue;
    }
    const content = representation.content;
    const mappings = new Map(
      content.fragmentTextMappings.map((mapping) => [mapping.fragmentId, mapping.ranges[0]]),
    );
    const words = representation.fragments.filter(
      (fragment) => fragment.type === BinaryFragmentType.BINARY_INSTRUCTION,
    );
    for (const word of words) {
      const wordRange = mappings.get(word.id)!;
      const fields = (indices.childrenByFragmentId.get(word.id) ?? [])
        .map((fragmentId) => mappings.get(fragmentId)!)
        .sort((left, right) => left.startOffset - right.startOffset);
      expect(fields, word.id).not.toHaveLength(0);
      expect(
        fields.map((field) => field.startOffset),
        word.id,
      ).toEqual([
        wordRange.startOffset,
        ...fields.slice(0, -1).map((field) => field.endOffset + 1),
      ]);
      expect(fields.at(-1)!.endOffset, word.id).toBe(wordRange.endOffset);
      expect(content.text.slice(wordRange.startOffset, wordRange.endOffset + 1), word.id).toMatch(
        /^[01]{16}$/,
      );
    }
  }
}
