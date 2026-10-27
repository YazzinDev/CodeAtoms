import { describe, expect, it } from "vitest";
import type { TreeNode } from "../../src/domain/model/representation/content/TreeNode";
import {
  projectTreeRows,
  type ProjectedTreeNode,
} from "../../src/application/services/TreeRowProjectionService";

describe("TreeRowProjectionService", () => {
  it("returns an empty array when given no roots", () => {
    const projectedRows: readonly ProjectedTreeNode[] = projectTreeRows([]);
    expect(projectedRows).toEqual([]);
  });

  it("flattens a hierarchy in depth-first order with structural metadata", () => {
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

    const projectedRows: readonly ProjectedTreeNode[] = projectTreeRows([rootNode]);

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

  it("supports multiple roots seamlessly", () => {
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

    const projectedRows: readonly ProjectedTreeNode[] = projectTreeRows([rootFirst, rootSecond]);
    expect(projectedRows.map((projectedRow) => projectedRow.node.fragmentId)).toEqual([
      "r1",
      "c1",
      "r2",
      "c2",
    ]);
  });

  it("handles deep linear chains without stack issues", () => {
    const chainDepth = 1000;
    let leafNode: TreeNode = {
      fragmentId: `node_${chainDepth}`,
      label: `Node ${chainDepth}`,
      children: [],
    };

    for (let currentDepth = chainDepth - 1; currentDepth >= 0; currentDepth--) {
      leafNode = {
        fragmentId: `node_${currentDepth}`,
        label: `Node ${currentDepth}`,
        children: [leafNode],
      };
    }

    const projectedRows: readonly ProjectedTreeNode[] = projectTreeRows([leafNode]);
    expect(projectedRows).toHaveLength(chainDepth + 1);
    expect(projectedRows[0].depth).toBe(0);
    expect(projectedRows[chainDepth].depth).toBe(chainDepth);
    expect(projectedRows[chainDepth].ancestorFragmentIds).toHaveLength(chainDepth);
  });
});
