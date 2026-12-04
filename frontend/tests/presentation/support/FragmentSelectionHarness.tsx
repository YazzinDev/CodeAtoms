import { useMemo } from "react";
import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { useFragmentSelection } from "../../../src/presentation/hooks/useFragmentSelection";
import { useRelatedFragments } from "../../../src/presentation/hooks/useRelatedFragmentIds";
import { buildFragmentLabels } from "../../../src/presentation/model/buildFragmentLabels";
import { RepresentationPanel } from "../../../src/presentation/components/organisms/representation-panel/RepresentationPanel";

/** Connects real selection state to text and tree panels for interaction and layout tests. */
export function FragmentSelectionHarness({ trace }: { readonly trace: CompilationTrace }) {
  const graphIndices = useMemo(() => buildGraphIndices(trace), [trace]);
  const labelByFragmentId = useMemo(() => buildFragmentLabels(trace.representations), [trace]);
  const selection = useFragmentSelection(graphIndices);
  const relatedFragments = useRelatedFragments(graphIndices, selection.selectedFragmentId);
  const previewFragments = useRelatedFragments(graphIndices, selection.previewFragmentId);

  return (
    <div
      data-selected-fragment={selection.selectedFragmentId ?? ""}
      data-preview-fragment={selection.previewFragmentId ?? ""}
      style={{ display: "flex", flex: 1, minHeight: 0, minWidth: 0 }}
    >
      {trace.representations.map((representation) => (
        <RepresentationPanel
          key={representation.id}
          representation={representation}
          headingId={`heading-${representation.id}`}
          title={representation.displayName}
          fragmentById={graphIndices.fragmentById}
          labelByFragmentId={labelByFragmentId}
          childrenByFragmentId={graphIndices.childrenByFragmentId}
          parentByFragmentId={graphIndices.parentByFragmentId}
          selectedRelatedFragments={relatedFragments}
          previewDirectFragmentIds={previewFragments.directFragmentIds}
          previewContextualFragmentIds={previewFragments.contextualFragmentIds}
          keyboardPreviewFragmentId={selection.keyboardPreviewFragmentId}
          hoveredFragmentId={selection.hoveredFragmentId}
          originRepresentationId={selection.originRepresentationId}
          onFragmentClick={selection.onFragmentClick}
          onFragmentHover={selection.onFragmentHover}
          onFragmentKeyboardPreview={selection.onFragmentKeyboardPreview}
        />
      ))}
    </div>
  );
}
