import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import { useTraceGraph } from "../../../src/presentation/hooks/useTraceGraph";
import { useFragmentSelection } from "../../../src/presentation/hooks/useFragmentSelection";
import { RepresentationPanel } from "../../../src/presentation/components/organisms/representation-panel/RepresentationPanel";

/** Connects real selection state to text and tree panels for interaction and layout tests. */
export function FragmentSelectionHarness({ trace }: { readonly trace: CompilationTrace }) {
  const { indices, panelGraph } = useTraceGraph(trace);
  const selection = useFragmentSelection(indices);

  return (
    <div
      data-selected-fragment={selection.selectedFragmentId ?? ""}
      data-preview-fragment={selection.highlights.previewFragmentId ?? ""}
      style={{ display: "flex", flex: 1, minHeight: 0, minWidth: 0 }}
    >
      {trace.representations.map((representation) => (
        <RepresentationPanel
          key={representation.id}
          representation={representation}
          graph={panelGraph}
          highlights={selection.highlights}
          onFragmentClick={selection.onFragmentClick}
          onFragmentHover={selection.onFragmentHover}
          onFragmentKeyboardPreview={selection.onFragmentKeyboardPreview}
        />
      ))}
    </div>
  );
}
