import { useMemo } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import {
  resolveOptimizationComparison,
  scopeOptimizationGraph,
} from "../../../application/services/OptimizationComparisonService";
import { resolveFragmentDepths } from "../../../application/services/TraceFocusService";
import { useFragmentSelection } from "../../hooks/useFragmentSelection";
import { useRelatedFragments } from "../../hooks/useRelatedFragmentIds";
import { RepresentationPanel } from "./representation-panel/RepresentationPanel";
import { RepresentationPanels } from "./representation-panel/RepresentationPanels";
import { FragmentSelectionStatus } from "../molecules/FragmentSelectionStatus";
import "./OptimizationComparisonPanels.css";
import "./representation-panel/representationPanels.css";

/** Keeps fragment selection inside the selected step's views. */
export function OptimizationComparisonPanels({
  trace,
  optimizationStep,
  graphIndices,
}: {
  readonly trace: CompilationTrace;
  readonly optimizationStep: OptimizationStep;
  readonly graphIndices: GraphIndices;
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
  const fragmentDepths = useMemo(
    () => resolveFragmentDepths(scopedComparisonGraphIndices),
    [scopedComparisonGraphIndices],
  );
  const comparisonSelection = useFragmentSelection(scopedComparisonGraphIndices);
  const scopedComparisonRelatedFragments = useRelatedFragments(
    scopedComparisonGraphIndices,
    comparisonSelection.selectedFragmentId,
  );
  const scopedComparisonPreviewFragments = useRelatedFragments(
    scopedComparisonGraphIndices,
    comparisonSelection.previewFragmentId,
  );
  const comparisonPanels = useMemo(
    () => [
      ...optimizationComparison.beforeRepresentations.map((representation) => ({
        representation,
        side: "before",
        title: `${representation.displayName} before`,
        optimizationChangeHighlight: {
          changedFragmentIds: optimizationComparison.beforeFragments,
          className: "optimization-change--before",
        },
      })),
      ...optimizationComparison.afterRepresentations.map((representation) => ({
        representation,
        side: "after",
        title: `${representation.displayName} after`,
        optimizationChangeHighlight: {
          changedFragmentIds: optimizationComparison.afterFragments,
          className: "optimization-change--after",
        },
      })),
    ],
    [optimizationComparison],
  );
  const comparisonChoices = useMemo(
    () =>
      comparisonPanels.map((comparisonPanel) => ({
        value: `${comparisonPanel.side}:${comparisonPanel.representation.id}`,
        label: comparisonPanel.title,
      })),
    [comparisonPanels],
  );
  return (
    <div className="optimization-comparison__panels">
      <FragmentSelectionStatus
        selectedFragmentId={comparisonSelection.selectedFragmentId}
        relatedFragments={scopedComparisonRelatedFragments}
        graphIndices={scopedComparisonGraphIndices}
      />
      <RepresentationPanels label="Before and after comparison" choices={comparisonChoices}>
        {comparisonPanels.map((comparisonPanel) => (
          <RepresentationPanel
            key={`${comparisonPanel.side}:${comparisonPanel.representation.id}`}
            representation={comparisonPanel.representation}
            fragmentById={scopedComparisonGraphIndices.fragmentById}
            childrenByFragmentId={scopedComparisonGraphIndices.childrenByFragmentId}
            title={comparisonPanel.title}
            optimizationChangeHighlight={comparisonPanel.optimizationChangeHighlight}
            fragmentDepths={fragmentDepths}
            selectedDirectFragmentIds={scopedComparisonRelatedFragments.directFragmentIds}
            selectedContextualFragmentIds={scopedComparisonRelatedFragments.contextualFragmentIds}
            previewDirectFragmentIds={scopedComparisonPreviewFragments.directFragmentIds}
            previewContextualFragmentIds={scopedComparisonPreviewFragments.contextualFragmentIds}
            hoveredFragmentId={comparisonSelection.hoveredFragmentId}
            originRepresentationId={comparisonSelection.originRepresentationId}
            onFragmentClick={comparisonSelection.onFragmentClick}
            onFragmentHover={comparisonSelection.onFragmentHover}
            onFragmentKeyboardPreview={comparisonSelection.onFragmentKeyboardPreview}
          />
        ))}
      </RepresentationPanels>
    </div>
  );
}
