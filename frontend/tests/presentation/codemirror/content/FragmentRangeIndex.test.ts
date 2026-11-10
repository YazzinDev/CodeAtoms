import { describe, expect, it } from "vitest";
import type { TextContent } from "../../../../src/domain/model/representation/content/TextContent";
import { FragmentRangeIndex } from "../../../../src/presentation/codemirror/content/FragmentRangeIndex";

describe("FragmentRangeIndex", () => {
  it("resolves a line-number-only fragment at the text on that line", () => {
    const index = new FragmentRangeIndex({
      text: "first\nsecond",
      fragmentTextMappings: [],
      lineNumberMappings: [{ fragmentId: "line-target", lineNumber: 2 }],
    });

    expect(index.findMostSpecificFragmentIdAt(7)).toBe("line-target");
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
