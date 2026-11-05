import type { TreeNode } from "../../../src/domain/model/representation/content/TreeNode";

/** Creates independent blocks with stable fragment names for scale scenarios. */
export function wideTree(blockCount: number, childrenPerBlock: number): TreeNode[] {
  return Array.from({ length: blockCount }, (_, blockIndex) => ({
    fragmentId: `parent_${blockIndex}`,
    label: `Block ${blockIndex}`,
    children: Array.from({ length: childrenPerBlock }, (_child, childIndex) => ({
      fragmentId: `child_${blockIndex}_${childIndex}`,
      label: `Statement ${childIndex}`,
      children: [],
    })),
  }));
}

/** Builds a chain iteratively so fixture setup does not consume the call stack. */
export function deepTree(chainDepth: number): TreeNode {
  let subtree: TreeNode = {
    fragmentId: `node_${chainDepth}`,
    label: `Node ${chainDepth}`,
    children: [],
  };
  for (let depth = chainDepth - 1; depth >= 0; depth--) {
    subtree = { fragmentId: `node_${depth}`, label: `Node ${depth}`, children: [subtree] };
  }
  return subtree;
}
