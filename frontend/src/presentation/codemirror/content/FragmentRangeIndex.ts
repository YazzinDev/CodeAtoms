import type { Range } from "@uiw/react-codemirror";
import { RangeSet, RangeValue } from "@uiw/react-codemirror";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { FragmentTextMapping } from "../../../domain/model/representation/content/FragmentTextMapping";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";

class FragmentRangeValue extends RangeValue {
  readonly fragmentId: FragmentId;

  constructor(fragmentId: FragmentId) {
    super();
    this.fragmentId = fragmentId;
  }
}

export interface MatchedFragmentRange {
  readonly fragmentId: FragmentId;
  readonly startOffset: number;
  readonly endOffset: number;
}

/** Converts inclusive fragment offsets into CodeMirror ranges with an exclusive end. */
function appendSelectableRanges(
  mapping: FragmentTextMapping,
  textLength: number,
  fragmentRanges: Range<FragmentRangeValue>[],
): void {
  for (const range of mapping.ranges) {
    // Only ranges containing document characters can be selected.
    if (range.endOffset >= textLength) {
      continue;
    }
    const value = new FragmentRangeValue(mapping.fragmentId);
    fragmentRanges.push(value.range(range.startOffset, range.endOffset + 1));
  }
}

/**
 * Indexes selectable text ranges for pointer and keyboard navigation.
 */
export class FragmentRangeIndex {
  private readonly ranges: RangeSet<FragmentRangeValue>;

  constructor(
    content: TextContent,
    private readonly fragmentDepths: ReadonlyMap<FragmentId, number> = new Map(),
  ) {
    const fragmentRanges: Range<FragmentRangeValue>[] = [];

    // Line-number references are scroll targets and do not select characters in the text.
    for (const mapping of content.fragmentTextMappings) {
      appendSelectableRanges(mapping, content.text.length, fragmentRanges);
    }

    this.ranges = RangeSet.of(fragmentRanges, true);
  }

  /** Orders occurrences by their start, with outer fragments before nested fragments. */
  rangesInDocumentOrder(): MatchedFragmentRange[] {
    const fragmentRanges: MatchedFragmentRange[] = [];
    for (
      const indexedRange = this.ranges.iter();
      indexedRange.value !== null;
      indexedRange.next()
    ) {
      fragmentRanges.push({
        fragmentId: indexedRange.value.fragmentId,
        startOffset: indexedRange.from,
        endOffset: indexedRange.to - 1,
      });
    }
    return fragmentRanges.sort(
      (leftFragmentRange, rightFragmentRange) =>
        leftFragmentRange.startOffset - rightFragmentRange.startOffset ||
        rightFragmentRange.endOffset - leftFragmentRange.endOffset ||
        (this.fragmentDepths.get(leftFragmentRange.fragmentId) ?? 0) -
          (this.fragmentDepths.get(rightFragmentRange.fragmentId) ?? 0),
    );
  }

  /** Enters a block with multiple children at its first mapped child in this occurrence. */
  resolveBlockFocusRange(
    markedRange: MatchedFragmentRange,
    childFragmentIds: readonly FragmentId[],
  ): MatchedFragmentRange {
    const directChildIds = new Set(childFragmentIds);
    // A single child does not make the marked fragment a group.
    if (directChildIds.size < 2) {
      return markedRange;
    }

    const indexedRange = this.ranges.iter(markedRange.startOffset);
    while (indexedRange.value !== null && indexedRange.from <= markedRange.endOffset) {
      // Other occurrences and overlapping fragments can share these positions.
      if (
        indexedRange.from >= markedRange.startOffset &&
        indexedRange.to - 1 <= markedRange.endOffset &&
        directChildIds.has(indexedRange.value.fragmentId)
      ) {
        return {
          fragmentId: indexedRange.value.fragmentId,
          startOffset: indexedRange.from,
          endOffset: indexedRange.to - 1,
        };
      }
      indexedRange.next();
    }
    return markedRange;
  }

  /**
   * Finds the smallest fragment range containing the given offset.
   */
  findMostSpecificFragmentIdAt(offset: number): FragmentId | undefined {
    return this.findMostSpecificFragmentRangeAt(offset)?.fragmentId;
  }

  /** Returns the same fragment and its inclusive text bounds for navigation. */
  findMostSpecificFragmentRangeAt(offset: number): MatchedFragmentRange | undefined {
    let smallestFragmentRange: MatchedFragmentRange | undefined;
    let smallestRangeLength: number = Infinity;
    let deepestFragmentDepth = -1;

    this.ranges.between(offset, offset + 1, (from, to, value) => {
      if (offset < from || offset >= to) {
        return;
      }

      const rangeLength: number = to - from;

      const candidateDepth = this.fragmentDepths.get(value.fragmentId) ?? 0;
      // Equal spans can belong to nested blocks and statements. Prefer the deepest fragment.
      if (
        rangeLength < smallestRangeLength ||
        (rangeLength === smallestRangeLength && candidateDepth > deepestFragmentDepth)
      ) {
        deepestFragmentDepth = candidateDepth;
        smallestRangeLength = rangeLength;
        smallestFragmentRange = {
          fragmentId: value.fragmentId,
          startOffset: from,
          endOffset: to - 1,
        };
      }
    });

    return smallestFragmentRange;
  }
}
