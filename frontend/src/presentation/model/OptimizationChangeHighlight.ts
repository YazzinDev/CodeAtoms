import type { FragmentId } from "../../domain/model/fragment/FragmentId";

/** Identifies changed fragments and their before/after color in the text and AST views of one optimization step. */
export interface OptimizationChangeHighlight {
  readonly changedFragmentIds: ReadonlySet<FragmentId>;
  readonly className: string;
}
