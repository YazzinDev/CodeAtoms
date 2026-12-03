import { describe, expect, it } from "vitest";
import { projectTreeRows } from "../../../src/application/services/TreeRowProjectionService";
import { deepTree, wideTree } from "../../fixtures/tree/largeTrees";

describe("Tree row projection for large trees", () => {
  it.each([
    { blockCount: 1000, expectedRows: 10001 },
    { blockCount: 10000, expectedRows: 100001 },
  ])(
    "projects every row of a $expectedRows-node tree in input order",
    ({ blockCount, expectedRows }) => {
      // Arrange
      const root = wideTree(blockCount, 9);

      // Act
      const rows = projectTreeRows(root);

      // Assert
      expect(rows).toHaveLength(expectedRows);
      expect(rows.slice(0, 4).map((row) => row.node.fragmentId)).toEqual([
        "root",
        "parent_0",
        "child_0_0",
        "child_0_1",
      ]);
      expect(rows.at(-1)).toMatchObject({
        node: { fragmentId: `child_${blockCount - 1}_8` },
        depth: 2,
        parentFragmentId: `parent_${blockCount - 1}`,
      });
      expect(new Set(rows.map((row) => row.node.fragmentId)).size).toBe(expectedRows);
    },
  );

  it("projects a 10,000-deep chain without losing ancestry", () => {
    // Arrange
    const chainDepth = 10000;
    const root = deepTree(chainDepth);

    // Act
    const rows = projectTreeRows(root);

    // Assert
    expect(rows).toHaveLength(chainDepth + 1);
    expect(rows.at(-1)).toMatchObject({
      node: { fragmentId: "node_10000" },
      depth: chainDepth,
      parentFragmentId: "node_9999",
      hasChildren: false,
    });
    expect(rows.at(-1)?.ancestorFragmentIds).toHaveLength(chainDepth);
    expect(rows.at(-1)?.ancestorFragmentIds.at(0)).toBe("node_0");
    expect(rows.at(-1)?.ancestorFragmentIds.at(-1)).toBe("node_9999");
  });
});
