import type { OptimizationStep } from "../../../domain/model/compilation/OptimizationStep";
import type { OptimizationStepDbDto } from "../dto/OptimizationStepDbDto";

/** Maps an optimization step's rule and state references between domain objects and database records. */
export const OptimizationStepDbMapper = {
  toDomain(storedStep: OptimizationStepDbDto): OptimizationStep {
    return {
      rule: storedStep.rule,
      explanation: storedStep.explanation,
      sourceFile: storedStep.sourceFile,
      beforeRepresentationIds: [...storedStep.beforeRepresentationIds],
      afterRepresentationIds: [...storedStep.afterRepresentationIds],
      changeRelationId: storedStep.changeRelationId,
    };
  },
  toDbDto(optimizationStep: OptimizationStep): OptimizationStepDbDto {
    return {
      rule: optimizationStep.rule,
      explanation: optimizationStep.explanation,
      sourceFile: optimizationStep.sourceFile,
      beforeRepresentationIds: [...optimizationStep.beforeRepresentationIds],
      afterRepresentationIds: [...optimizationStep.afterRepresentationIds],
      changeRelationId: optimizationStep.changeRelationId,
    };
  },
};
