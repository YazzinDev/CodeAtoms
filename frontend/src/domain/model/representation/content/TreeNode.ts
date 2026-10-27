import type { FragmentId } from "../../fragment/FragmentId";

export interface TreeNode {
  readonly fragmentId: FragmentId;
  readonly label: string;
  readonly children: readonly TreeNode[];
}
