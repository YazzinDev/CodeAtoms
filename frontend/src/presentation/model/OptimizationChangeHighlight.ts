import type { FragmentId } from "../../domain/model/fragment/FragmentId";

export const REMOVED = {
  appearance: "removed",
  label: "Removed",
  className: "optimization-change--before",
} as const;

export const ADDED = {
  appearance: "added",
  label: "Added",
  className: "optimization-change--after",
} as const;

/** The legend, text and tree views share the label and style for each side of a step. */
export type OptimizationChangeHighlight = (typeof REMOVED | typeof ADDED) & {
  readonly changedFragmentIds: ReadonlySet<FragmentId>;
};
