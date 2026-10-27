import type { FragmentId } from "../../fragment/FragmentId";
import type { TextRange } from "./TextRange";

export interface FragmentTextMapping {
  readonly fragmentId: FragmentId;
  readonly ranges: readonly TextRange[];
}
