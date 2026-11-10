import type { FragmentId } from "../../fragment/FragmentId";

export interface FragmentLineNumberMapping {
  readonly fragmentId: FragmentId;
  readonly lineNumber: number;
}
