import { describe, expect, it } from "vitest";
import type { TreeNode } from "../../src/domain/model/representation/content/TreeNode";
import { projectTreeRows } from "../../src/application/services/TreeRowProjectionService";
import { resolveTreeNodeHighlight } from "../../src/presentation/components/organisms/TreeRepresentationViewer";

describe("Large Datasets & Tree Performance Benchmarks", () => {
  it("projects a 10,000-node wide tree within the performance budget", () => {
    const parentBlockCount = 1000;
    const childrenPerBlock = 9; // 1,000 parents + 9,000 children = 10,000 nodes

    const syntheticRoots: TreeNode[] = [];
    for (let parentIndex = 0; parentIndex < parentBlockCount; parentIndex++) {
      const childNodes: TreeNode[] = [];
      for (let childIndex = 0; childIndex < childrenPerBlock; childIndex++) {
        childNodes.push({
          fragmentId: `child_${parentIndex}_${childIndex}`,
          label: `Statement ${childIndex}`,
          children: [],
        });
      }
      syntheticRoots.push({
        fragmentId: `parent_${parentIndex}`,
        label: `Block ${parentIndex}`,
        children: childNodes,
      });
    }

    const startTimeMs = performance.now();
    const visibleRows = projectTreeRows(syntheticRoots);
    const durationMs = performance.now() - startTimeMs;

    expect(visibleRows).toHaveLength(10000);
    expect(durationMs).toBeLessThan(50);
  });

  it("handles a 100,000-node synthetic tree within memory and latency limits", () => {
    const blockCount = 10000;
    const childrenPerBlock = 9; // 10,000 * 10 = 100,000 nodes

    const largeRoots: TreeNode[] = [];
    for (let blockIndex = 0; blockIndex < blockCount; blockIndex++) {
      const childNodes: TreeNode[] = [];
      for (let childIndex = 0; childIndex < childrenPerBlock; childIndex++) {
        childNodes.push({
          fragmentId: `candidate_child_${blockIndex}_${childIndex}`,
          label: `Child ${childIndex}`,
          children: [],
        });
      }
      largeRoots.push({
        fragmentId: `candidate_parent_${blockIndex}`,
        label: `Parent ${blockIndex}`,
        children: childNodes,
      });
    }

    const startTimeMs = performance.now();
    const flattenedRows = projectTreeRows(largeRoots);
    const durationMs = performance.now() - startTimeMs;

    expect(flattenedRows).toHaveLength(100000);
    // Flattening 100k nodes in JS heap stack typically takes ~40-90ms.
    expect(durationMs).toBeLessThan(250);
  });

  it("scales depth-first traversal and highlight resolution to a 10,000-deep chain", () => {
    const chainDepth = 10000;
    let leafNode: TreeNode = {
      fragmentId: `node_${chainDepth}`,
      label: `Deepest ${chainDepth}`,
      children: [],
    };

    for (let currentDepth = chainDepth - 1; currentDepth >= 0; currentDepth--) {
      leafNode = {
        fragmentId: `node_${currentDepth}`,
        label: `Chain Level ${currentDepth}`,
        children: [leafNode],
      };
    }

    const startTimeMs = performance.now();
    const flattenedRows = projectTreeRows([leafNode]);
    const durationMs = performance.now() - startTimeMs;

    expect(flattenedRows).toHaveLength(chainDepth + 1);
    expect(durationMs).toBeLessThan(600);

    const deepestRow = flattenedRows[chainDepth];
    const highlightStartTimeMs = performance.now();
    const highlightResolution = resolveTreeNodeHighlight(
      deepestRow.node.fragmentId,
      deepestRow.ancestorFragmentIds,
      new Set(["node_0"]),
      new Set(),
      new Set(),
      new Set(),
    );
    const highlightDurationMs = performance.now() - highlightStartTimeMs;

    expect(highlightResolution.labelClassName).toContain("representation-tree__label--highlighted");
    expect(highlightDurationMs).toBeLessThan(5);
  });
});
