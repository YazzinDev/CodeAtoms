import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import { OPTIMIZATION_RULE_LABELS } from "../../model/optimizationRuleLabels";
import "./OptimizationStepOption.css";

interface OptimizationStepOptionProps {
  readonly optimizationStep: OptimizationStep;
  readonly stepNumber: number;
  readonly optionId: string;
  readonly isSelected: boolean;
  readonly onSelectOptimizationStep: (changeRelationId: string) => void;
}

/** Shows the rule and explanation for one selectable optimization step. */
export function OptimizationStepOption({
  optimizationStep,
  stepNumber,
  optionId,
  isSelected,
  onSelectOptimizationStep,
}: OptimizationStepOptionProps) {
  return (
    <div
      id={optionId}
      role="option"
      className="optimization-comparison__step"
      aria-selected={isSelected}
      onClick={(event) => {
        // Step navigation keeps the confirmed fragment selection.
        event.stopPropagation();
        onSelectOptimizationStep(optimizationStep.changeRelationId);
      }}
    >
      <strong>
        {stepNumber}. {OPTIMIZATION_RULE_LABELS[optimizationStep.rule]}
      </strong>
      <span>{optimizationStep.explanation}</span>
    </div>
  );
}
