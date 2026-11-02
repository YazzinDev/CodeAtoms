import { useMemo } from "react";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import type { GraphIndices } from "../../../domain/services/GraphIndices";
import { OptimizationStepList } from "./OptimizationStepList";
import { OptimizationComparisonPanels } from "./OptimizationComparisonPanels";
import "./OptimizationComparisonView.css";

interface OptimizationComparisonViewProps {
  readonly trace: CompilationTrace;
  readonly sourceFile: string;
  readonly graphIndices: GraphIndices;
  readonly selectedRelationId?: string;
  readonly onSelectOptimizationStep: (relationId: string) => void;
}

/** Displays one source file's steps and the selected before/after comparison. */
export function OptimizationComparisonView({
  trace,
  sourceFile,
  graphIndices,
  selectedRelationId,
  onSelectOptimizationStep,
}: OptimizationComparisonViewProps) {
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
      (optimizationStep) => optimizationStep.relationId === selectedRelationId,
    ) ?? optimizationSteps[0];

  // An optimization tab is opened only for a source with recorded steps.
  if (!selectedStep) {
    return <p>There are no optimization steps for this file.</p>;
  }

  return (
    <div className="optimization-comparison" aria-label={`Optimizations for ${sourceFile}`}>
      <OptimizationStepList
        optimizationSteps={optimizationSteps}
        selectedRelationId={selectedStep.relationId}
        onSelectOptimizationStep={onSelectOptimizationStep}
      />
      {/* A new step resets the fragment selection in the comparison panels. */}
      <OptimizationComparisonPanels
        key={selectedStep.relationId}
        trace={trace}
        optimizationStep={selectedStep}
        graphIndices={graphIndices}
      />
    </div>
  );
}
