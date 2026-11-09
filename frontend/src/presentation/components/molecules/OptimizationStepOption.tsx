import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";
import "./OptimizationStepOption.css";

interface OptimizationStepOptionProps {
  readonly optimizationStep: OptimizationStep;
  readonly stepNumber: number;
  readonly optionId: string;
  readonly isSelected: boolean;
  readonly onSelectOptimizationStep: (relationId: string) => void;
}

// The trace stores rule identifiers while the option shows readable names.
const ruleNames: Record<OptimizationRule, string> = {
  [OptimizationRule.CONSTANT_FOLDING]: "Constant Folding",
  [OptimizationRule.UNREACHABLE_CODE_ELIMINATION]: "Dead Code Elimination",
  [OptimizationRule.CONSTANT_PROPAGATION]: "Constant Propagation",
  [OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION]: "Dead Assignment Elimination",
};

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
      onClick={() => onSelectOptimizationStep(optimizationStep.relationId)}
    >
      <strong>
        {stepNumber}. {ruleNames[optimizationStep.rule]}
      </strong>
      <span>{optimizationStep.explanation}</span>
    </div>
  );
}
