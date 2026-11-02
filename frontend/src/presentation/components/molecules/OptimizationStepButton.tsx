import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";
import { Button } from "../atoms/Button";
import "./OptimizationStepButton.css";

interface OptimizationStepButtonProps {
  readonly optimizationStep: OptimizationStep;
  readonly stepNumber: number;
  readonly isSelected: boolean;
  readonly onSelectOptimizationStep: (relationId: string) => void;
}

// The trace stores rule identifiers while the button shows readable names.
const ruleNames: Record<OptimizationRule, string> = {
  [OptimizationRule.CONSTANT_FOLDING]: "Constant Folding",
  [OptimizationRule.UNREACHABLE_CODE_ELIMINATION]: "Dead Code Elimination",
  [OptimizationRule.CONSTANT_PROPAGATION]: "Constant Propagation",
  [OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION]: "Dead Assignment Elimination",
};

/** Shows the rule and explanation for one selectable optimization step. */
export function OptimizationStepButton({
  optimizationStep,
  stepNumber,
  isSelected,
  onSelectOptimizationStep,
}: OptimizationStepButtonProps) {
  return (
    <Button
      appearance="plain"
      className="optimization-comparison__step"
      aria-pressed={isSelected}
      onClick={() => onSelectOptimizationStep(optimizationStep.relationId)}
    >
      <strong>
        {stepNumber}. {ruleNames[optimizationStep.rule]}
      </strong>
      <span>{optimizationStep.explanation}</span>
    </Button>
  );
}
