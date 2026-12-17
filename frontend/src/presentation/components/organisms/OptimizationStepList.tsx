import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import { memo, useId } from "react";
import { useListboxNavigation } from "../../hooks/useListboxNavigation";
import { OPTIMIZATION_RULE_LABELS } from "../../model/optimizationRuleLabels";
import { OptimizationStepOption } from "../molecules/OptimizationStepOption";
import "./OptimizationStepList.css";

interface OptimizationStepListProps {
  readonly optimizationSteps: readonly OptimizationStep[];
  readonly selectedChangeRelationId: string;
  readonly onSelectOptimizationStep: (changeRelationId: string) => void;
}

/** Keeps the steps of one source file available while comparing their changes. */
export const OptimizationStepList = memo(function OptimizationStepList({
  optimizationSteps,
  selectedChangeRelationId,
  onSelectOptimizationStep,
}: OptimizationStepListProps) {
  const stepListId = useId();
  const hintId = useId();
  const selectedStepIndex = optimizationSteps.findIndex(
    (optimizationStep) => optimizationStep.changeRelationId === selectedChangeRelationId,
  );

  const { listboxRef, selectWithPointer, handleListboxKeyDown, handleListboxFocus } =
    useListboxNavigation(
      selectedStepIndex,
      optimizationSteps.map((step) => OPTIMIZATION_RULE_LABELS[step.rule]),
      (stepIndex) => onSelectOptimizationStep(optimizationSteps[stepIndex].changeRelationId),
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
        onFocus={handleListboxFocus}
      >
        {optimizationSteps.map((optimizationStep, stepIndex) => (
          <OptimizationStepOption
            key={optimizationStep.changeRelationId}
            optimizationStep={optimizationStep}
            stepNumber={stepIndex + 1}
            optionId={`${stepListId}-step-${stepIndex}`}
            isSelected={optimizationStep.changeRelationId === selectedChangeRelationId}
            onSelectOptimizationStep={() => selectWithPointer(stepIndex)}
          />
        ))}
      </div>
      <p id={hintId} className="ui-accessible-text">
        Use arrow keys, Home or End to select a step. Type to search by rule.
      </p>
    </aside>
  );
});
