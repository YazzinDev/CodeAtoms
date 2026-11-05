import { describe, expect, it } from "vitest";
import { projectTreeRows } from "../../../src/application/services/TreeRowProjectionService";
import {
  collectTreeHighlightRowRanges,
  indexTreeSubtreeRowRanges,
} from "../../../src/presentation/model/TreeHighlightRowRanges";

function treeRows() {
  return projectTreeRows([
    {
      fragmentId: "parent",
      label: "Parent",
      children: [
        {
          fragmentId: "child",
          label: "Child",
          children: [{ fragmentId: "leaf", label: "Leaf", children: [] }],
        },
        { fragmentId: "sibling", label: "Sibling", children: [] },
        { fragmentId: "last", label: "Last", children: [] },
      ],
    },
    { fragmentId: "other-root", label: "Other", children: [] },
  ]);
}

describe("Tree highlight ranges", () => {
  it("indexes descendants without including the following sibling or root", () => {
    // Arrange
    const rows = treeRows();

    // Act
    const subtreeRanges = indexTreeSubtreeRowRanges(rows);

    // Assert
    expect(subtreeRanges).toEqual(
      new Map([
        ["parent", { startRowIndex: 0, endRowIndex: 5 }],
        ["child", { startRowIndex: 1, endRowIndex: 3 }],
        ["leaf", { startRowIndex: 2, endRowIndex: 3 }],
        ["sibling", { startRowIndex: 3, endRowIndex: 4 }],
        ["last", { startRowIndex: 4, endRowIndex: 5 }],
        ["other-root", { startRowIndex: 5, endRowIndex: 6 }],
      ]),
    );
  });

  it.each([
    {
      scenario: "combines nested selections",
      selected: ["leaf", "parent", "child"],
      expected: [{ startRowIndex: 0, endRowIndex: 5 }],
    },
    {
      scenario: "joins adjacent subtrees in reverse selection order",
      selected: ["sibling", "child"],
      expected: [{ startRowIndex: 1, endRowIndex: 4 }],
    },
    {
      scenario: "preserves gaps between selected subtrees",
      selected: ["child", "last"],
      expected: [
        { startRowIndex: 1, endRowIndex: 3 },
        { startRowIndex: 4, endRowIndex: 5 },
      ],
    },
    {
      scenario: "ignores fragments in another representation",
      selected: ["text-fragment"],
      expected: [],
    },
    { scenario: "leaves an empty selection unmarked", selected: [], expected: [] },
  ])("$scenario", ({ selected, expected }) => {
    // Arrange
    const subtreeRanges = indexTreeSubtreeRowRanges(treeRows());

    // Act
    const highlights = collectTreeHighlightRowRanges(subtreeRanges, new Set(selected));

    // Assert
    expect(highlights).toEqual(expected);
  });

  it("indexes an empty tree without subtrees", () => {
    // Arrange
    const rows = projectTreeRows([]);

    // Act
    const subtreeRanges = indexTreeSubtreeRowRanges(rows);

    // Assert
    expect(subtreeRanges).toEqual(new Map());
  });
});
