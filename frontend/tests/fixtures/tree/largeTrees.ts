import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import { AstFragmentType } from "../../../src/domain/model/fragment/AstFragmentType";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import type { TreeNode } from "../../../src/domain/model/representation/content/TreeNode";

/** Creates sibling blocks with stable fragment names for scale scenarios. */
export function wideTree(blockCount: number, childrenPerBlock: number): TreeNode {
  const blocks = Array.from({ length: blockCount }, (_, blockIndex) => ({
    fragmentId: `parent_${blockIndex}`,
    label: `Block ${blockIndex}`,
    children: Array.from({ length: childrenPerBlock }, (_child, childIndex) => ({
      fragmentId: `child_${blockIndex}_${childIndex}`,
      label: `Statement ${childIndex}`,
      children: [],
    })),
  }));
  return { fragmentId: "root", label: "Root", children: blocks };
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

/** Keeps the AST, fragments and containment edges in the same order down to the leaf. */
export function deepTreeTrace(depth: number): CompilationTrace {
  return {
    representations: [
      {
        id: "ast",
        displayName: "AST",
        sources: [],
        content: { root: deepTree(depth) },
        fragments: Array.from({ length: depth + 1 }, (_, index) => ({
          id: `node_${index}`,
          type: AstFragmentType.STATEMENT_BLOCK_NODE,
        })),
      },
    ],
    relations: Array.from({ length: depth }, (_, index) => ({
      id: `edge_${index}`,
      type: RelationType.CONTAINS,
      sources: new Set([`node_${index}`]),
      targets: new Set([`node_${index + 1}`]),
    })),
    optimizationSteps: [],
  };
}
