import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import { fallbackFragmentLabel } from "../../model/fragmentSpeechLabels";

interface FragmentSelectionStatusProps {
  readonly selectedFragmentId: FragmentId | null;
  readonly labelByFragmentId: ReadonlyMap<FragmentId, string>;
}

/** Announces the fragment that becomes the reference for related matches. */
export function FragmentSelectionStatus({
  selectedFragmentId,
  labelByFragmentId,
}: FragmentSelectionStatusProps) {
  const selectedDescription =
    selectedFragmentId === null
      ? ""
      : (labelByFragmentId.get(selectedFragmentId) ?? fallbackFragmentLabel);
  return (
    <div className="ui-accessible-text" aria-live="polite" aria-atomic="true">
      {selectedDescription && (
        <span key={selectedFragmentId}>{selectedDescription}. Direct match.</span>
      )}
    </div>
  );
}
