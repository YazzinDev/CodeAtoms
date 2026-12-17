import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { OptimizationChangeHighlight } from "../../model/OptimizationChangeHighlight";
import { describeFragmentAnnouncement } from "../../model/fragmentRelationDescription";
import { fallbackFragmentLabel } from "../../model/fragmentSpeechLabels";

interface FragmentSelectionStatusProps {
  readonly selectedFragmentId: FragmentId | null;
  readonly parentByFragmentId: ReadonlyMap<FragmentId, FragmentId>;
  readonly optimizationChange?: OptimizationChangeHighlight;
  readonly labelByFragmentId: ReadonlyMap<FragmentId, string>;
}

/** Announces the fragment that becomes the reference for related matches. */
export function FragmentSelectionStatus({
  selectedFragmentId,
  labelByFragmentId,
  parentByFragmentId,
  optimizationChange,
}: FragmentSelectionStatusProps) {
  const selectedDescription =
    selectedFragmentId === null
      ? ""
      : describeFragmentAnnouncement({
          fragmentId: selectedFragmentId,
          label: labelByFragmentId.get(selectedFragmentId) ?? fallbackFragmentLabel,
          relation: "selected",
          parentByFragmentId,
          optimizationChange,
        });
  return (
    <div className="ui-accessible-text" aria-live="polite" aria-atomic="true">
      {selectedDescription && <span key={selectedFragmentId}>{selectedDescription}</span>}
    </div>
  );
}
