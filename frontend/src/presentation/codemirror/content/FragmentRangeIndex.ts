import type { Range } from "@uiw/react-codemirror";
import { RangeSet, RangeValue } from "@uiw/react-codemirror";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { TextContent } from "../../../domain/model/representation/content/TextContent";
import { resolveFragmentNavigationMappings } from "./resolveFragmentNavigationMappings";

class FragmentRangeValue extends RangeValue {
  readonly fragmentId: FragmentId;

  constructor(fragmentId: FragmentId) {
    super();
    this.fragmentId = fragmentId;
  }
}

interface MatchedFragmentRange {
  readonly fragmentId: FragmentId;
  readonly startOffset: number;
  readonly endOffset: number;
}

/**
 * Indexes text ranges for efficient fragment lookup by document offset.
 */
export class FragmentRangeIndex {
  private readonly ranges: RangeSet<FragmentRangeValue>;

  constructor(
    content: TextContent,
    private readonly fragmentDepths: ReadonlyMap<FragmentId, number> = new Map(),
  ) {
    const fragmentRanges: Range<FragmentRangeValue>[] = [];

    for (const mapping of resolveFragmentNavigationMappings(content)) {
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
