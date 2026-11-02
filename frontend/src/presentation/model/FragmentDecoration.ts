import type { FragmentId } from "../../domain/model/fragment/FragmentId";

/** Describes a visual mark for fragments and their tree descendants. */
export interface FragmentDecoration {
  readonly fragmentIds: ReadonlySet<FragmentId>;
  readonly className: string;
}
