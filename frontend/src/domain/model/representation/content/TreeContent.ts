import type { TreeNode } from "./TreeNode";

/**
 * Supports multiple roots to display independent AST subtrees in snippet mode
 * without exposing the automatically generated wrapper structure.
 */
export interface TreeContent {
  readonly roots: readonly TreeNode[];
}
