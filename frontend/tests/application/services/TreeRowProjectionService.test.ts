import { deepTree } from "../../fixtures/tree/largeTrees";
import { describe, expect, it } from "vitest";
import type { TreeNode } from "../../../src/domain/model/representation/content/TreeNode";
import {
  projectTreeRows,
  type ProjectedTreeNode,
} from "../../../src/application/services/TreeRowProjectionService";

describe("TreeRowProjectionService", () => {
  it("returns an empty array when given no roots", () => {
    // Arrange
    const roots: TreeNode[] = [];

    // Act
    const projectedRows = projectTreeRows(roots);

    // Assert
    expect(projectedRows).toEqual([]);
  });

  it("flattens a hierarchy in depth-first order with structural metadata", () => {
    // Arrange
    const rootNode: TreeNode = {
      fragmentId: "root",
      label: "Root",
      children: [
        {
          fragmentId: "childA",
          label: "Child A",
          children: [{ fragmentId: "grandchildA1", label: "Grandchild A1", children: [] }],
        },
        { fragmentId: "childB", label: "Child B", children: [] },
      ],
    };

    // Act
    const projectedRows: readonly ProjectedTreeNode[] = projectTreeRows([rootNode]);

    // Assert
    expect(projectedRows.map((projectedRow) => projectedRow.node.fragmentId)).toEqual([
      "root",
      "childA",
      "grandchildA1",
      "childB",
    ]);
    expect(projectedRows.map((projectedRow) => projectedRow.depth)).toEqual([0, 1, 2, 1]);
    expect(projectedRows[0].hasChildren).toBe(true);
    expect(projectedRows[1].hasChildren).toBe(true);
    expect(projectedRows[2].hasChildren).toBe(false);
    expect(projectedRows[2].ancestorFragmentIds).toEqual(["root", "childA"]);
    expect(projectedRows[2].parentFragmentId).toBe("childA");
  });

  it("projects each tree root and its descendants in input order", () => {
    // Arrange
    const rootFirst: TreeNode = {
      fragmentId: "r1",
      label: "R1",
      children: [{ fragmentId: "c1", label: "C1", children: [] }],
    };
    const rootSecond: TreeNode = {
      fragmentId: "r2",
      label: "R2",
      children: [{ fragmentId: "c2", label: "C2", children: [] }],
    };

    // Act
    const projectedRows: readonly ProjectedTreeNode[] = projectTreeRows([rootFirst, rootSecond]);

    // Assert
    expect(projectedRows.map((projectedRow) => projectedRow.node.fragmentId)).toEqual([
      "r1",
      "c1",
      "r2",
      "c2",
    ]);
  });

  it("projects deeply nested tree rows without overflowing the call stack", () => {
    // Arrange
    const chainDepth = 1000;
    const tree = deepTree(chainDepth);

    // Act
    const projectedRows: readonly ProjectedTreeNode[] = projectTreeRows([tree]);

    // Assert
    expect(projectedRows).toHaveLength(chainDepth + 1);
    expect(projectedRows[0].depth).toBe(0);
    expect(projectedRows[chainDepth].depth).toBe(chainDepth);
    expect(projectedRows[chainDepth].ancestorFragmentIds).toHaveLength(chainDepth);
  });
});
