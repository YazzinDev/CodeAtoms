import { describe, expect, it } from "vitest";
import { calculateTextScrollTarget } from "../../../../src/application/services/RepresentationScrollService";
import { resolveFragmentNavigationMappings } from "../../../../src/presentation/codemirror/content/resolveFragmentNavigationMappings";

describe("line number navigation", () => {
  it("scrolls to the line referenced by a fragment", () => {
    const fragmentTextMappings = resolveFragmentNavigationMappings({
      text: "first\nsecond\nthird",
      fragmentTextMappings: [],
      lineNumberMappings: [{ fragmentId: "target", lineNumber: 2 }],
    });
    const resolveLineLayoutAtOffset = (offset: number) => ({
      top: offset * 20,
      bottom: offset * 20 + 20,
      height: 20,
    });

    const target = calculateTextScrollTarget(fragmentTextMappings, new Set(["target"]), new Set(), {
      clientHeight: 40,
      scrollHeight: 1000,
      defaultLineHeight: 20,
      docLength: 18,
      resolveLineLayoutAtOffset,
    });

    expect(fragmentTextMappings).toEqual([
      { fragmentId: "target", ranges: [{ startOffset: 6, endOffset: 11 }] },
    ]);
    expect(target?.targetScrollTop).toBe(80);
  });
});
