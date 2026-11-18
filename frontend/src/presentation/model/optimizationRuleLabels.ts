import { OptimizationRule } from "../../domain/model/compilation/OptimizationStep";

export const OPTIMIZATION_RULE_LABELS: Readonly<Record<OptimizationRule, string>> = {
  [OptimizationRule.CONSTANT_FOLDING]: "Constant Folding",
  [OptimizationRule.CONSTANT_PROPAGATION]: "Constant Propagation",
  [OptimizationRule.UNREACHABLE_CODE_ELIMINATION]: "Unreachable Code Elimination",
  [OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION]: "Dead Assignment Elimination",
  [OptimizationRule.UNUSED_VARIABLE_ELIMINATION]: "Unused Variable Elimination",
};
