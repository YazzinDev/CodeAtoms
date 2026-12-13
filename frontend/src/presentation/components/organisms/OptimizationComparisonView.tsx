import { memo, useMemo, useState } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import { OptimizationStepList } from "./OptimizationStepList";
import { OptimizationComparisonPanels } from "./OptimizationComparisonPanels";
import "./OptimizationComparisonView.css";

interface OptimizationComparisonViewProps {
  readonly trace: CompilationTrace;
  readonly sourceFile: string;
  readonly graphIndices: GraphIndices;
  readonly labelByFragmentId: ReadonlyMap<FragmentId, string>;
  readonly hidden?: boolean;
}

/** Displays one source file's steps and the selected before/after comparison. */
export const OptimizationComparisonView = memo(function OptimizationComparisonView({
  trace,
  sourceFile,
  graphIndices,
  labelByFragmentId,
  hidden = false,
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

  // An optimization tab is opened only for a source with recorded steps.
  if (!selectedStep) {
    return <p>There are no optimization steps for this file.</p>;
  }

  return (
    <section
      className="optimization-comparison"
      aria-label={`Optimizations for ${sourceFile}`}
      hidden={hidden}
    >
      <OptimizationStepList
        optimizationSteps={optimizationSteps}
        selectedChangeRelationId={selectedStep.changeRelationId}
        onSelectOptimizationStep={selectOptimizationStep}
      />
      {optimizationSteps.map((optimizationStep) => (
        <OptimizationComparisonPanels
          key={optimizationStep.changeRelationId}
          trace={trace}
          optimizationStep={optimizationStep}
          graphIndices={graphIndices}
          labelByFragmentId={labelByFragmentId}
          hidden={hidden || optimizationStep !== selectedStep}
        />
      ))}
    </section>
  );
});
