import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { TreeNode } from "../../domain/model/representation/content/TreeNode";

/** Each row keeps a reference to its node and its immediate position in the tree. */
export interface ProjectedTreeNode {
  readonly node: TreeNode;
  readonly depth: number;
  readonly hasChildren: boolean;
  readonly parentFragmentId: FragmentId | null;
}

/** Flattens the tree in pre-order with constant storage per row, even for long chains. */
export function projectTreeRows(root: TreeNode): readonly ProjectedTreeNode[] {
  const projectedRows: ProjectedTreeNode[] = [];
  const pendingRows: ProjectedTreeNode[] = [createRow(root, 0, null)];

  while (pendingRows.length > 0) {
    const row = pendingRows.pop()!;
    projectedRows.push(row);

    // Push siblings in reverse so the leftmost child is visited first.
    const { children, fragmentId } = row.node;
    for (let childIndex = children.length - 1; childIndex >= 0; childIndex--) {
      pendingRows.push(createRow(children[childIndex], row.depth + 1, fragmentId));
    }
  }

  return projectedRows;
}

function createRow(
  node: TreeNode,
  depth: number,
  parentFragmentId: FragmentId | null,
): ProjectedTreeNode {
  return { node, depth, parentFragmentId, hasChildren: node.children.length > 0 };
}
