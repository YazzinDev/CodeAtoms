import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import type { OptimizationStepDbDto } from "../dto/OptimizationStepDbDto";

/** Maps an optimization step's rule and state references between domain objects and database records. */
export const OptimizationStepDbMapper = {
  toDomain(storedStep: OptimizationStepDbDto): OptimizationStep {
    return {
      rule: storedStep.rule,
      explanation: storedStep.explanation,
      sourceFile: storedStep.sourceFile,
      beforeAst: storedStep.beforeAst,
      beforeJack: storedStep.beforeJack,
      afterAst: storedStep.afterAst,
      afterJack: storedStep.afterJack,
      relationId: storedStep.relationId,
    };
  },
  toDto(optimizationStep: OptimizationStep): OptimizationStepDbDto {
    return {
      rule: optimizationStep.rule,
      explanation: optimizationStep.explanation,
      sourceFile: optimizationStep.sourceFile,
      beforeAst: optimizationStep.beforeAst,
      beforeJack: optimizationStep.beforeJack,
      afterAst: optimizationStep.afterAst,
      afterJack: optimizationStep.afterJack,
      relationId: optimizationStep.relationId,
    };
  },
};
