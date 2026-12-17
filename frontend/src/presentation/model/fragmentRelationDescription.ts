import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { RelatedFragments } from "../hooks/useRelatedFragmentIds";
import type { OptimizationChangeHighlight } from "./OptimizationChangeHighlight";

interface FragmentAnnouncement {
  readonly fragmentId: FragmentId;
  readonly label: string;
  readonly parentByFragmentId: ReadonlyMap<FragmentId, FragmentId>;
  readonly relation: RelatedFragments | "selected";
  readonly optimizationChange?: OptimizationChangeHighlight;
}

/** A child can have its own match and inherit a change from an enclosing block. */
export function describeFragmentAnnouncement({
  fragmentId,
  label,
  parentByFragmentId,
  relation,
  optimizationChange,
}: FragmentAnnouncement): string {
  let match: string | undefined;
  let change: string | undefined;
  let candidate: FragmentId | undefined = fragmentId;

  // A fragment's own match takes priority over matches on its ancestors.
  while (candidate !== undefined) {
    match ??= matchDescription(candidate, relation);
    // A changed ancestor can cover the fragment even when a nearer match is present.
    if (optimizationChange?.changedFragmentIds.has(candidate)) {
      change = optimizationChange.label;
    }
    // A match alone is sufficient outside the optimization comparison.
    if (match && (!optimizationChange || change)) {
      break;
    }
    candidate = parentByFragmentId.get(candidate);
  }

  const description = `${label}. ${match ?? "No match"}.`;
  return change ? `${description} ${change}.` : description;
}

function matchDescription(
  fragmentId: FragmentId,
  relation: FragmentAnnouncement["relation"],
): string | undefined {
  // The confirmed selection is itself the reference for direct matches.
  if (relation === "selected" || relation.directFragmentIds.has(fragmentId)) {
    return "Direct match";
  }
  return relation.contextualFragmentIds.has(fragmentId) ? "Related context" : undefined;
}
