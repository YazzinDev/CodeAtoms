import { describe, expect, it } from "vitest";
import { projectTreeRows } from "../../src/application/services/TreeRowProjectionService";
import {
  collectTreeHighlightRowRanges,
  indexTreeSubtreeRowRanges,
} from "../../src/presentation/model/TreeHighlightRowRanges";

const subtreeRowRangesByFragmentId = indexTreeSubtreeRowRanges(
  projectTreeRows([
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
  ]),
);

describe("Tree highlight ranges", () => {
  it("indexes descendants without including the following sibling or root", () => {
    expect(subtreeRowRangesByFragmentId.get("parent")).toEqual({
      startRowIndex: 0,
      endRowIndex: 5,
    });
    expect(subtreeRowRangesByFragmentId.get("child")).toEqual({ startRowIndex: 1, endRowIndex: 3 });
    expect(subtreeRowRangesByFragmentId.get("leaf")).toEqual({ startRowIndex: 2, endRowIndex: 3 });
    expect(subtreeRowRangesByFragmentId.get("other-root")).toEqual({
      startRowIndex: 5,
      endRowIndex: 6,
    });
  });

  it("combines nested selections into one outer interval", () => {
    expect(
      collectTreeHighlightRowRanges(
        subtreeRowRangesByFragmentId,
        new Set(["leaf", "parent", "child"]),
      ),
    ).toEqual([{ startRowIndex: 0, endRowIndex: 5 }]);
  });

  it("joins adjacent subtrees regardless of selection order", () => {
    expect(
      collectTreeHighlightRowRanges(subtreeRowRangesByFragmentId, new Set(["sibling", "child"])),
    ).toEqual([{ startRowIndex: 1, endRowIndex: 4 }]);
  });

  it("keeps unselected rows between separate boxes", () => {
    expect(
      collectTreeHighlightRowRanges(subtreeRowRangesByFragmentId, new Set(["child", "last"])),
    ).toEqual([
      { startRowIndex: 1, endRowIndex: 3 },
      { startRowIndex: 4, endRowIndex: 5 },
    ]);
  });

  it("ignores fragments belonging to another representation", () => {
    expect(
      collectTreeHighlightRowRanges(subtreeRowRangesByFragmentId, new Set(["text-fragment"])),
    ).toEqual([]);
    expect(collectTreeHighlightRowRanges(subtreeRowRangesByFragmentId, new Set())).toEqual([]);
    expect(indexTreeSubtreeRowRanges([]).size).toBe(0);
  });
});
