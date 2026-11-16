import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import { useId } from "react";
import { useListboxNavigation } from "../../hooks/useListboxNavigation";
import { OptimizationStepOption } from "../molecules/OptimizationStepOption";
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
  const stepListId = useId();
  const hintId = useId();
  const selectedStepIndex = optimizationSteps.findIndex(
    (optimizationStep) => optimizationStep.relationId === selectedRelationId,
  );

  const { listboxRef, selectWithPointer, handleListboxKeyDown } = useListboxNavigation(
    selectedStepIndex,
    optimizationSteps.length,
    (stepIndex) => onSelectOptimizationStep(optimizationSteps[stepIndex].relationId),
  );

  return (
    <aside className="optimization-comparison__steps" aria-label="Optimization steps">
      <h2>Optimizations</h2>
      <div
        ref={listboxRef}
        role="listbox"
        aria-label="Optimization steps"
        aria-describedby={hintId}
        aria-activedescendant={`${stepListId}-step-${selectedStepIndex}`}
        tabIndex={0}
        className="optimization-comparison__step-list"
        onKeyDown={handleListboxKeyDown}
      >
        {optimizationSteps.map((optimizationStep, stepIndex) => (
          <OptimizationStepOption
            key={optimizationStep.relationId}
            optimizationStep={optimizationStep}
            stepNumber={stepIndex + 1}
            optionId={`${stepListId}-step-${stepIndex}`}
            isSelected={optimizationStep.relationId === selectedRelationId}
            onSelectOptimizationStep={() => selectWithPointer(stepIndex)}
          />
        ))}
      </div>
      <p id={hintId} className="ui-accessible-text">
        Arrow keys: select an optimization step.
      </p>
    </aside>
  );
}
