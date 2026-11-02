import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import { OptimizationStepButton } from "../molecules/OptimizationStepButton";
import "./OptimizationStepList.css";

interface OptimizationStepListProps {
  readonly optimizationSteps: readonly OptimizationStep[];
  readonly selectedRelationId: string;
  readonly onSelectOptimizationStep: (relationId: string) => void;
}

/** Keeps the steps of one source file available while comparing their changes. */
export function OptimizationStepList({
  optimizationSteps,
  selectedRelationId,
  onSelectOptimizationStep,
}: OptimizationStepListProps) {
  return (
    <aside className="optimization-comparison__steps" aria-label="Optimization steps">
      <h2>Optimizations</h2>
      <div className="optimization-comparison__step-list">
        {/* Each button identifies its step by the optimization relation. */}
        {optimizationSteps.map((optimizationStep, stepIndex) => (
          <OptimizationStepButton
            key={optimizationStep.relationId}
            optimizationStep={optimizationStep}
            stepNumber={stepIndex + 1}
            isSelected={optimizationStep.relationId === selectedRelationId}
            onSelectOptimizationStep={onSelectOptimizationStep}
          />
        ))}
      </div>
    </aside>
  );
}
