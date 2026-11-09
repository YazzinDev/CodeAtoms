import { useMemo } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import { JackStage } from "../../../domain/model/representation/JackStage";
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

/** Keeps fragment selection inside the selected step's four views. */
export function OptimizationComparisonPanels({
  trace,
  optimizationStep,
  graphIndices,
}: {
  readonly trace: CompilationTrace;
  readonly optimizationStep: OptimizationStep;
  readonly graphIndices: GraphIndices;
}) {
  // Resolve the four states and changed fragments recorded for this step.
  const optimizationComparison = useMemo(
    () => resolveOptimizationComparison(trace, optimizationStep, graphIndices),
    [trace, optimizationStep, graphIndices],
  );

  // Keep fragment navigation inside the four displayed representations.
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
  const jackDisplayName =
    trace.representations.find((representation) => representation.stage === JackStage.JACK)
      ?.displayName ?? "JACK";
  const astDisplayName =
    trace.representations.find((representation) => representation.stage === JackStage.AST)
      ?.displayName ?? "AST";

  // Before and after panels share their side's changed fragments.
  const comparisonPanels = useMemo(
    () => [
      {
        representation: optimizationComparison.beforeJack,
        title: `${jackDisplayName} before`,
        optimizationChangeHighlight: {
          changedFragmentIds: optimizationComparison.beforeFragments,
          className: "optimization-change--before",
        },
      },
      {
        representation: optimizationComparison.afterJack,
        title: `${jackDisplayName} after`,
        optimizationChangeHighlight: {
          changedFragmentIds: optimizationComparison.afterFragments,
          className: "optimization-change--after",
        },
      },
      {
        representation: optimizationComparison.beforeAst,
        title: `${astDisplayName} before`,
        optimizationChangeHighlight: {
          changedFragmentIds: optimizationComparison.beforeFragments,
          className: "optimization-change--before",
        },
      },
      {
        representation: optimizationComparison.afterAst,
        title: `${astDisplayName} after`,
        optimizationChangeHighlight: {
          changedFragmentIds: optimizationComparison.afterFragments,
          className: "optimization-change--after",
        },
      },
    ],
    [optimizationComparison, jackDisplayName, astDisplayName],
  );
  const comparisonChoices = useMemo(
    () =>
      comparisonPanels.map((comparisonPanel) => ({
        value: comparisonPanel.representation.id,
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
            key={comparisonPanel.representation.id}
            representation={comparisonPanel.representation}
            fragmentById={scopedComparisonGraphIndices.fragmentById}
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
