import type { Range } from "@uiw/react-codemirror";
import { RangeSet, RangeValue } from "@uiw/react-codemirror";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { FragmentTextMapping } from "../../../domain/model/representation/content/FragmentTextMapping";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import { resolveFragmentNavigationMappings } from "./resolveFragmentNavigationMappings";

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

/**
 * Indexes text ranges for efficient fragment lookup by document offset.
 */
export class FragmentRangeIndex {
  readonly navigationMappings: readonly FragmentTextMapping[];
  private readonly ranges: RangeSet<FragmentRangeValue>;

  constructor(
    content: TextContent,
    private readonly fragmentDepths: ReadonlyMap<FragmentId, number> = new Map(),
  ) {
    const fragmentRanges: Range<FragmentRangeValue>[] = [];

    this.navigationMappings = resolveFragmentNavigationMappings(content);
    for (const mapping of this.navigationMappings) {
      for (const range of mapping.ranges) {
        // An empty final line has a scroll position but no character to select.
        if (range.endOffset >= content.text.length) {
          continue;
        }
        const value: FragmentRangeValue = new FragmentRangeValue(mapping.fragmentId);

        fragmentRanges.push(value.range(range.startOffset, range.endOffset + 1));
      }
    }

    this.ranges = RangeSet.of(fragmentRanges, true);
  }

  /** Provides navigable occurrences in text order, including fragments with the same start. */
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
    return fragmentRanges;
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
