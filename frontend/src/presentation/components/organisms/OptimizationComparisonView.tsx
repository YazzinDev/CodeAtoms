import { memo, useCallback, useMemo, useState } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import type { FragmentHighlights } from "../../hooks/useFragmentHighlights";
import type { FragmentSelectionHandlers } from "../../hooks/useFragmentSelection";
import type { PanelGraph } from "../../hooks/useTraceGraph";
import { OptimizationStepList } from "./OptimizationStepList";
import { OptimizationComparisonPanels } from "./OptimizationComparisonPanels";
import "./OptimizationComparisonView.css";

interface OptimizationComparisonViewProps extends FragmentSelectionHandlers {
  readonly trace: CompilationTrace;
  readonly sourceFile: string;
  readonly graphIndices: GraphIndices;
  readonly panelGraph: PanelGraph;
  readonly highlights: FragmentHighlights | null;
  readonly resetView: () => void;
}

/** Displays one source file's steps and the selected before/after comparison. */
export const OptimizationComparisonView = memo(function OptimizationComparisonView({
  trace,
  sourceFile,
  graphIndices,
  panelGraph,
  highlights,
  resetView,
  ...handlers
}: OptimizationComparisonViewProps) {
  const [selectedChangeRelationId, selectOptimizationStep] = useState<string>();
  // Show only this file's steps and reuse them until the trace or file changes.
  const optimizationSteps = useMemo(
    () =>
      trace.optimizationSteps.filter(
        (optimizationStep) => optimizationStep.sourceFile === sourceFile,
      ),
    [trace, sourceFile],
  );

  // Restore the selected step or start with the first step for this file.
  const selectedStep =
    optimizationSteps.find(
      (optimizationStep) => optimizationStep.changeRelationId === selectedChangeRelationId,
    ) ?? optimizationSteps[0];

  // Keep the step list independent of fragment previews in the comparison.
  const handleStepChange = useCallback(
    (changeRelationId: string) => {
      // Selecting the current step leaves its scroll position intact.
      if (changeRelationId !== selectedStep?.changeRelationId) {
        resetView();
        selectOptimizationStep(changeRelationId);
      }
    },
    [resetView, selectedStep],
  );

  // An optimization tab is opened only for a source with recorded steps.
  if (!selectedStep) {
    return <p>There are no optimization steps for this file.</p>;
  }

  return (
    <section
      className="optimization-comparison"
      aria-label={`Optimizations for ${sourceFile}`}
      hidden={highlights === null}
    >
      <OptimizationStepList
        optimizationSteps={optimizationSteps}
        selectedChangeRelationId={selectedStep.changeRelationId}
        onSelectOptimizationStep={handleStepChange}
      />
      {optimizationSteps.map((optimizationStep) => (
        <OptimizationComparisonPanels
          key={optimizationStep.changeRelationId}
          trace={trace}
          optimizationStep={optimizationStep}
          graphIndices={graphIndices}
          panelGraph={panelGraph}
          highlights={optimizationStep === selectedStep ? highlights : null}
          {...handlers}
        />
      ))}
    </section>
  );
});
