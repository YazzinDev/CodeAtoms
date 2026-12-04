import { describe, expect, it } from "vitest";
import type { TextContent } from "../../../../src/domain/model/representation/content/TextContent";
import { FragmentRangeIndex } from "../../../../src/presentation/codemirror/content/FragmentRangeIndex";

describe("FragmentRangeIndex", () => {
  it("orders an instruction before operands that share its start", () => {
    const index = new FragmentRangeIndex({
      text: "D=A\n0;JMP",
      fragmentTextMappings: [
        { fragmentId: "destination", ranges: [{ startOffset: 0, endOffset: 0 }] },
        { fragmentId: "compute", ranges: [{ startOffset: 0, endOffset: 2 }] },
        { fragmentId: "block", ranges: [{ startOffset: 0, endOffset: 8 }] },
        { fragmentId: "source", ranges: [{ startOffset: 2, endOffset: 2 }] },
      ],
      lineNumberMappings: [],
    });

    expect(index.rangesInDocumentOrder().map((range) => range.fragmentId)).toEqual([
      "block",
      "compute",
      "destination",
      "source",
    ]);
    expect(index.findMostSpecificFragmentIdAt(0)).toBe("destination");
  });

  it("orders equal spans from the outer fragment to its nested fragment", () => {
    const index = new FragmentRangeIndex(
      {
        text: "return;",
        fragmentTextMappings: [
          { fragmentId: "statement", ranges: [{ startOffset: 0, endOffset: 6 }] },
          { fragmentId: "block", ranges: [{ startOffset: 0, endOffset: 6 }] },
        ],
        lineNumberMappings: [],
      },
      new Map([
        ["block", 1],
        ["statement", 2],
      ]),
    );

    expect(index.rangesInDocumentOrder().map((range) => range.fragmentId)).toEqual([
      "block",
      "statement",
    ]);
  });

  it("only enters text-mapped children inside the marked occurrence of a block", () => {
    const rangeIndex = new FragmentRangeIndex({
      text: "A B\nC D",
      fragmentTextMappings: [
        {
          fragmentId: "block",
          ranges: [
            { startOffset: 0, endOffset: 2 },
            { startOffset: 4, endOffset: 6 },
          ],
        },
        { fragmentId: "overlapping", ranges: [{ startOffset: 0, endOffset: 2 }] },
        { fragmentId: "second-child", ranges: [{ startOffset: 4, endOffset: 6 }] },
      ],
      lineNumberMappings: [{ fragmentId: "second-line", lineNumber: 2 }],
    });
    const firstOccurrence = { fragmentId: "block", startOffset: 0, endOffset: 2 };
    const secondOccurrence = { fragmentId: "block", startOffset: 4, endOffset: 6 };
    const childFragmentIds = ["unmapped-child", "second-child", "second-line"];

    expect(rangeIndex.resolveBlockFocusRange(firstOccurrence, childFragmentIds)).toEqual(
      firstOccurrence,
    );
    expect(rangeIndex.resolveBlockFocusRange(secondOccurrence, childFragmentIds)).toEqual({
      fragmentId: "second-child",
      startOffset: 4,
      endOffset: 6,
    });
    expect(rangeIndex.resolveBlockFocusRange(secondOccurrence, ["second-child"])).toEqual(
      secondOccurrence,
    );
  });

  it("keeps line-number references out of selectable text ranges", () => {
    const index = new FragmentRangeIndex({
      text: "first\nsecond",
      fragmentTextMappings: [],
      lineNumberMappings: [{ fragmentId: "line-target", lineNumber: 2 }],
    });

    expect(index.rangesInDocumentOrder()).toEqual([]);
    expect(index.findMostSpecificFragmentIdAt(7)).toBeUndefined();
    expect(index.findMostSpecificFragmentIdAt(1)).toBeUndefined();
  });

  const jackContent: TextContent = {
    text: "let a[i] = 5;",
    lineNumberMappings: [],
    fragmentTextMappings: [
      {
        fragmentId: "J_LET",
        ranges: [{ startOffset: 0, endOffset: 12 }],
      },
      {
        fragmentId: "J_TARGET",
        ranges: [{ startOffset: 4, endOffset: 7 }],
      },
      {
        fragmentId: "J_INDEX",
        ranges: [{ startOffset: 6, endOffset: 6 }],
      },
      {
        fragmentId: "J_VALUE",
        ranges: [{ startOffset: 11, endOffset: 11 }],
      },
    ],
  };

  const vmContent: TextContent = {
    text: "push local 0\npop that 0",
    lineNumberMappings: [],
    fragmentTextMappings: [
      {
        fragmentId: "V_LET",
        ranges: [{ startOffset: 0, endOffset: 22 }],
      },
      {
        fragmentId: "V_TARGET",
        ranges: [{ startOffset: 0, endOffset: 22 }],
      },
      {
        fragmentId: "V_ARRAY_BASE",
        ranges: [{ startOffset: 0, endOffset: 11 }],
      },
      {
        fragmentId: "V_WRITE_ELEMENT",
        ranges: [{ startOffset: 13, endOffset: 22 }],
      },
    ],
  };

  it("returns undefined when no fragment covers the offset", () => {
    // Arrange
    const index = new FragmentRangeIndex(structuredClone(jackContent));
    const offsetOutsideSource = 50;

    // Act
    const selectedFragment = index.findMostSpecificFragmentIdAt(offsetOutsideSource);

    // Assert
    expect(selectedFragment).toBeUndefined();
  });

  it.each([
    { content: jackContent, offset: 6, expectedFragment: "J_INDEX" },
    { content: jackContent, offset: 4, expectedFragment: "J_TARGET" },
    { content: jackContent, offset: 0, expectedFragment: "J_LET" },
    { content: vmContent, offset: 15, expectedFragment: "V_WRITE_ELEMENT" },
  ])("selects $expectedFragment at offset $offset", ({ content, offset, expectedFragment }) => {
    // Arrange
    const index = new FragmentRangeIndex(structuredClone(content));

    // Act
    const selectedFragment = index.findMostSpecificFragmentIdAt(offset);

    // Assert
    expect(selectedFragment).toBe(expectedFragment);
  });
});

it.each([{ fragmentOrder: ["statement", "block"] }, { fragmentOrder: ["block", "statement"] }])(
  "prefers the deepest fragment for equal spans in $fragmentOrder order",
  ({ fragmentOrder }) => {
    // Arrange
    const content: TextContent = {
      text: "return;",
      lineNumberMappings: [],
      fragmentTextMappings: fragmentOrder.map((fragmentId) => ({
        fragmentId,
        ranges: [{ startOffset: 0, endOffset: 6 }],
      })),
    };
    const index = new FragmentRangeIndex(
      content,
      new Map([
        ["block", 1],
        ["statement", 2],
      ]),
    );

    // Act
    const selectedFragment = index.findMostSpecificFragmentIdAt(0);

    // Assert
    expect(selectedFragment).toBe("statement");
  },
);
