import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import { FragmentStatus } from "../molecules/FragmentStatus";
import { HighlightLegend } from "../molecules/HighlightLegend";
import "./ExplorerFooter.css";

interface ExplorerFooterProps {
  readonly selectedFragmentId: FragmentId | null;
  readonly previewFragmentId: FragmentId | null;
  readonly graphIndices: GraphIndices;
}

/** Resolve status labels here so the page only supplies its existing selection state. */
export function ExplorerFooter({
  selectedFragmentId,
  previewFragmentId,
  graphIndices,
}: ExplorerFooterProps) {
  const selectedFragment = selectedFragmentId
    ? graphIndices.fragmentById.get(selectedFragmentId)
    : undefined;
  const selectedRepresentation = selectedFragmentId
    ? graphIndices.representationByFragmentId.get(selectedFragmentId)
    : undefined;
  const previewFragment = previewFragmentId
    ? graphIndices.fragmentById.get(previewFragmentId)
    : undefined;
  const hasSeparatePreview = previewFragmentId !== null && previewFragmentId !== selectedFragmentId;
  return (
    <footer className="compiler-explorer__footer">
      <HighlightLegend />
      <div className="compiler-explorer__status">
        {selectedFragmentId ? (
          <FragmentStatus
            fragmentId={selectedFragmentId}
            fragmentType={selectedFragment?.type}
            stage={selectedRepresentation?.stage}
          />
        ) : (
          <span className="compiler-explorer__status-empty">Selected: None</span>
        )}
        {hasSeparatePreview && (
          <FragmentStatus
            fragmentId={previewFragmentId}
            fragmentType={previewFragment?.type}
            preview
          />
        )}
      </div>
    </footer>
  );
}
