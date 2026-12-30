import { z } from "zod";
import type { TreeNode } from "../../domain/model/representation/content/TreeNode";

/** Copies the fields shared by API, database and domain trees without recursing through the AST. */
export function copyTreeNode(root: TreeNode): TreeNode {
  const rootCopy = copyNodeFields(root);
  const pending = [{ source: root, target: rootCopy }];

  while (pending.length > 0) {
    const { source, target } = pending.pop()!;

    // Attach siblings in source order before processing any of their descendants.
    for (const child of source.children) {
      const childCopy = copyNodeFields(child);
      target.children.push(childCopy);
      pending.push({ source: child, target: childCopy });
    }
  }

  return rootCopy;
}

function copyNodeFields(node: TreeNode) {
  return { fragmentId: node.fragmentId, label: node.label, children: new Array<TreeNode>() };
}

const nodeFields = z.object({
  fragmentId: z.string(),
  label: z.string(),
  children: z.array(z.unknown()),
});

/** Checks each stored or imported node at its own level so tree depth cannot exhaust the call stack. */
function hasTreeShape(root: unknown): root is TreeNode {
  const pending = [root];
  const visited = new Set<unknown>();
  while (pending.length > 0) {
    const node = pending.pop();
    const fields = nodeFields.safeParse(node);
    // Stored object graphs may contain cycles or share nodes between parents.
    if (!fields.success || visited.has(node)) {
      return false;
    }
    visited.add(node);
    for (const child of fields.data.children) {
      pending.push(child);
    }
  }
  return true;
}

/** Keeps only the declared node fields when parsing API payloads and database records. */
export const treeNodeSchema = z
  .custom<TreeNode>(hasTreeShape, "Invalid tree node")
  .transform(copyTreeNode);
