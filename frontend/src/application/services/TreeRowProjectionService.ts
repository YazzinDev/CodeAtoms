import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { TreeNode } from "../../domain/model/representation/content/TreeNode";

/**
 * Projected row representation for virtualized tree rendering.
 */
export interface ProjectedTreeNode {
  readonly node: TreeNode;
  readonly depth: number;
  readonly hasChildren: boolean;
  readonly parentFragmentId: FragmentId | null;
  readonly ancestorFragmentIds: readonly FragmentId[];
}

/**
 * Stack entry used during iterative tree flattening.
 * Uses an explicit heap-allocated stack (TreeTraversalStep[]) to protect against
 * call-stack overflows on arbitrarily deep trees (e.g. synthetic chains with 10,000+ nodes).
 */
interface TreeTraversalStep {
  readonly node: TreeNode;
  readonly depth: number;
  readonly parentFragmentId: FragmentId | null;
  readonly ancestorFragmentIds: readonly FragmentId[];
}

/**
 * Projects a hierarchical tree into a flat list of nodes for virtualized rendering.
 *
 * An explicit heap stack avoids call-stack overflow on deep AST structures (10,000+ nodes).
 */
export function projectTreeRows(rootNodes: readonly TreeNode[]): readonly ProjectedTreeNode[] {
  if (rootNodes.length === 0) {
    return [];
  }

  const projectedRows: ProjectedTreeNode[] = [];
  const traversalStack: TreeTraversalStep[] = [];

  // Push roots in reverse order so that popping processes the first root first.
  for (let rootIndex = rootNodes.length - 1; rootIndex >= 0; rootIndex--) {
    traversalStack.push({
      node: rootNodes[rootIndex],
      depth: 0,
      parentFragmentId: null,
      ancestorFragmentIds: [],
    });
  }

  while (traversalStack.length > 0) {
    const activeTraversalStep = traversalStack.pop()!;
    const currentNode = activeTraversalStep.node;
    const hasChildren = currentNode.children.length > 0;

    projectedRows.push({
      node: currentNode,
      depth: activeTraversalStep.depth,
      hasChildren,
      parentFragmentId: activeTraversalStep.parentFragmentId,
      ancestorFragmentIds: activeTraversalStep.ancestorFragmentIds,
    });

    if (hasChildren) {
      appendChildrenToTraversalStack(
        currentNode,
        activeTraversalStep.depth + 1,
        activeTraversalStep.ancestorFragmentIds,
        traversalStack,
      );
    }
  }

  return projectedRows;
}

/**
 * Pushes child nodes in reverse order so the leftmost child is popped and processed first.
 * Preserves pre-order traversal (parent node precedes its children in the projected sequence).
 */
function appendChildrenToTraversalStack(
  parentNode: TreeNode,
  childDepth: number,
  ancestorFragmentIds: readonly FragmentId[],
  traversalStack: TreeTraversalStep[],
): void {
  const nextAncestorIds: readonly FragmentId[] = [...ancestorFragmentIds, parentNode.fragmentId];
  const children = parentNode.children;

  for (let childIndex = children.length - 1; childIndex >= 0; childIndex--) {
    traversalStack.push({
      node: children[childIndex],
      depth: childDepth,
      parentFragmentId: parentNode.fragmentId,
      ancestorFragmentIds: nextAncestorIds,
    });
  }
}
