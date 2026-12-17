import { memo, useMemo } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import { resolveOptimizationComparison } from "../../../application/services/OptimizationComparisonService";
import type { FragmentHighlights } from "../../hooks/useFragmentHighlights";
import type { FragmentSelectionHandlers } from "../../hooks/useFragmentSelection";
import type { PanelGraph } from "../../hooks/useTraceGraph";
import { ADDED, REMOVED } from "../../model/OptimizationChangeHighlight";
import { RepresentationPanel } from "./representation-panel/RepresentationPanel";
import { RepresentationPanels } from "./representation-panel/RepresentationPanels";
import "./OptimizationComparisonPanels.css";
import "./representation-panel/representationPanels.css";

/** Combines the trace selection with the changes recorded for one step. */
export const OptimizationComparisonPanels = memo(function OptimizationComparisonPanels({
  trace,
  optimizationStep,
  graphIndices,
  panelGraph,
  highlights,
  ...handlers
}: FragmentSelectionHandlers & {
  readonly trace: CompilationTrace;
  readonly optimizationStep: OptimizationStep;
  readonly graphIndices: GraphIndices;
  readonly panelGraph: PanelGraph;
  readonly highlights: FragmentHighlights | null;
}) {
  // Resolve the states and changed fragments recorded for this step.
  const optimizationComparison = useMemo(
    () => resolveOptimizationComparison(trace, optimizationStep, graphIndices),
    [trace, optimizationStep, graphIndices],
  );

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
            ...REMOVED,
          },
        })),
        ...optimizationComparison.afterRepresentations.map((representation) => ({
          representation,
          value: `after:${representation.id}`,
          label: `${representation.displayName} after`,
          optimizationChangeHighlight: {
            changedFragmentIds: optimizationComparison.afterFragments,
            ...ADDED,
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
    <div className="optimization-comparison__panels" hidden={highlights === null}>
      <RepresentationPanels label="Before and after comparison" choices={comparisonPanels}>
        {(comparisonPanel) => (
          <RepresentationPanel
            key={comparisonPanel.value}
            representation={comparisonPanel.representation}
            title={comparisonPanel.label}
            optimizationChangeHighlight={comparisonPanel.optimizationChangeHighlight}
            graph={panelGraph}
            highlights={highlights}
            {...handlers}
          />
        )}
      </RepresentationPanels>
    </div>
  );
});
