import { memo, useMemo } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import {
  resolveOptimizationComparison,
  scopeOptimizationGraph,
} from "../../../application/services/OptimizationComparisonService";
import { usePanelGraph } from "../../hooks/useTraceGraph";
import { useFragmentSelection } from "../../hooks/useFragmentSelection";
import { RepresentationPanel } from "./representation-panel/RepresentationPanel";
import { RepresentationPanels } from "./representation-panel/RepresentationPanels";
import { FragmentSelectionStatus } from "../molecules/FragmentSelectionStatus";
import "./OptimizationComparisonPanels.css";
import "./representation-panel/representationPanels.css";

/** Keeps fragment selection inside the selected step's views. */
export const OptimizationComparisonPanels = memo(function OptimizationComparisonPanels({
  trace,
  optimizationStep,
  graphIndices,
  labelByFragmentId,
  hidden,
}: {
  readonly trace: CompilationTrace;
  readonly optimizationStep: OptimizationStep;
  readonly graphIndices: GraphIndices;
  readonly labelByFragmentId: ReadonlyMap<FragmentId, string>;
  readonly hidden: boolean;
}) {
  // Resolve the states and changed fragments recorded for this step.
  const optimizationComparison = useMemo(
    () => resolveOptimizationComparison(trace, optimizationStep, graphIndices),
    [trace, optimizationStep, graphIndices],
  );

  // Keep fragment navigation inside the displayed representations.
  const scopedComparisonGraphIndices = useMemo(
    () => scopeOptimizationGraph(graphIndices, optimizationComparison),
    [graphIndices, optimizationComparison],
  );
  const panelGraph = usePanelGraph(scopedComparisonGraphIndices, labelByFragmentId);
  const selection = useFragmentSelection(scopedComparisonGraphIndices, !hidden);

  // Text comparisons precede trees while each kind keeps its before/after order.
  const comparisonPanels = useMemo(
    () =>
      [
        ...optimizationComparison.beforeRepresentations.map((representation) => ({
          representation,
          value: `before:${representation.id}`,
          label: `${representation.displayName} before`,
          optimizationChangeHighlight: {
            changedFragmentIds: optimizationComparison.beforeFragments,
            className: "optimization-change--before",
          },
        })),
        ...optimizationComparison.afterRepresentations.map((representation) => ({
          representation,
          value: `after:${representation.id}`,
          label: `${representation.displayName} after`,
          optimizationChangeHighlight: {
            changedFragmentIds: optimizationComparison.afterFragments,
            className: "optimization-change--after",
          },
        })),
      ].sort(
        (firstPanel, secondPanel) =>
          Number("root" in firstPanel.representation.content) -
          Number("root" in secondPanel.representation.content),
      ),
    [optimizationComparison],
  );
  return (
    <div className="optimization-comparison__panels" hidden={hidden}>
      <FragmentSelectionStatus
        selectedFragmentId={selection.selectedFragmentId}
        labelByFragmentId={labelByFragmentId}
      />
      <RepresentationPanels label="Before and after comparison" choices={comparisonPanels}>
        {(comparisonPanel) => (
          <RepresentationPanel
            key={comparisonPanel.value}
            representation={comparisonPanel.representation}
            title={comparisonPanel.label}
            optimizationChangeHighlight={comparisonPanel.optimizationChangeHighlight}
            graph={panelGraph}
            highlights={hidden ? null : selection.highlights}
            onFragmentClick={selection.onFragmentClick}
            onFragmentHover={selection.onFragmentHover}
            onFragmentKeyboardPreview={selection.onFragmentKeyboardPreview}
          />
        )}
      </RepresentationPanels>
    </div>
  );
});
