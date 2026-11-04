import { describe, expect, it } from "vitest";
import type { TextContent } from "../../src/domain/model/representation/content/TextContent";
import { FragmentRangeIndex } from "../../src/presentation/codemirror/content/FragmentRangeIndex";

describe("FragmentRangeIndex", () => {
  const jackContent: TextContent = {
    text: "let a[i] = 5;",
    fragmentMappings: [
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
    fragmentMappings: [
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
    const index = new FragmentRangeIndex(jackContent);
    expect(index.findMostSpecificFragmentIdAt(50)).toBeUndefined();
  });

  it("finds the most specific (smallest) fragment at a character position", () => {
    const jackIndex = new FragmentRangeIndex(jackContent);
    // At offset 6 ('i'), J_INDEX is the most specific fragment.
    expect(jackIndex.findMostSpecificFragmentIdAt(6)).toBe("J_INDEX");
    // At offset 4 ('a'), J_TARGET is the most specific fragment.
    expect(jackIndex.findMostSpecificFragmentIdAt(4)).toBe("J_TARGET");
    // At offset 0 ('l'), J_LET is the most specific fragment.
    expect(jackIndex.findMostSpecificFragmentIdAt(0)).toBe("J_LET");

    const vmIndex = new FragmentRangeIndex(vmContent);
    // At offset 15 ('pop that 0'), V_WRITE_ELEMENT is the most specific fragment.
    expect(vmIndex.findMostSpecificFragmentIdAt(15)).toBe("V_WRITE_ELEMENT");
  });
});

it("prefers the deepest fragment for equal spans regardless of mapping order", () => {
  for (const fragmentOrder of [
    ["statement", "block"],
    ["block", "statement"],
  ]) {
    const content: TextContent = {
      text: "return;",
      fragmentMappings: fragmentOrder.map((fragmentId) => ({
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
    expect(index.findMostSpecificFragmentIdAt(0)).toBe("statement");
  }
});
