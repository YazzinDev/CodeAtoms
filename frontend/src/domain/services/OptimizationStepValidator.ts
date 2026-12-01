import type { CompilationTrace } from "../model/compilation/CompilationTrace";
import type { OptimizationStep } from "../model/compilation/OptimizationStep";
import type { FragmentId } from "../model/fragment/FragmentId";
import { RelationType } from "../model/relation/RelationType";
import type { Representation } from "../model/representation/Representation";
import type { ValidationError } from "./TraceValidator";

/** Checks optimization references and relations without relying on representation stages. */
export function validateOptimizationSteps(
  trace: CompilationTrace,
  representationByFragmentId: ReadonlyMap<FragmentId, Representation>,
): ValidationError[] {
  const errors: ValidationError[] = [];
  const representationById = new Map(
    trace.representations.map((representation) => [representation.id, representation]),
  );
  const relationById = new Map(trace.relations.map((relation) => [relation.id, relation]));
  const previousStepBySource = new Map<string, OptimizationStep>();
  const usedRelations = new Set<string>();

  for (const optimizationStep of trace.optimizationSteps) {
    const beforeRepresentationIds = new Set(optimizationStep.beforeRepresentationIds);
    const afterRepresentationIds = new Set(optimizationStep.afterRepresentationIds);
    const stepRepresentationIds = [...beforeRepresentationIds, ...afterRepresentationIds];
    const relation = relationById.get(optimizationStep.changeRelationId);
    const previousStep = previousStepBySource.get(optimizationStep.sourceFile);
    previousStepBySource.set(optimizationStep.sourceFile, optimizationStep);
    const validRepresentationLists =
      beforeRepresentationIds.size > 0 &&
      afterRepresentationIds.size > 0 &&
      beforeRepresentationIds.size === optimizationStep.beforeRepresentationIds.length &&
      afterRepresentationIds.size === optimizationStep.afterRepresentationIds.length;
    const validSourceOwnership = stepRepresentationIds.every((representationId) =>
      representationById.get(representationId)?.sources.includes(optimizationStep.sourceFile),
    );
    const validHistorySequence =
      !previousStep ||
      (previousStep.afterRepresentationIds.length === beforeRepresentationIds.size &&
        previousStep.afterRepresentationIds.every((representationId) =>
          beforeRepresentationIds.has(representationId),
        ));
    const validOptimizationRelation =
      relation?.type === RelationType.OPTIMIZED_TO &&
      [...relation.sources].every((fragmentId) => {
        const owner = representationByFragmentId.get(fragmentId);
        return owner !== undefined && beforeRepresentationIds.has(owner.id);
      }) &&
      [...relation.targets].every((fragmentId) => {
        const owner = representationByFragmentId.get(fragmentId);
        return owner !== undefined && afterRepresentationIds.has(owner.id);
      });
    const relationIsNew = !usedRelations.has(optimizationStep.changeRelationId);
    usedRelations.add(optimizationStep.changeRelationId);
    // Invalid references or relations cannot describe a consistent step.
    if (
      !validRepresentationLists ||
      !validSourceOwnership ||
      !validHistorySequence ||
      !validOptimizationRelation ||
      !relationIsNew
    ) {
      errors.push(invalidStep(optimizationStep));
    }
  }
  for (const relation of trace.relations) {
    // Every optimization relation needs a step in the history.
    if (relation.type === RelationType.OPTIMIZED_TO && !usedRelations.has(relation.id)) {
      errors.push({
        code: "INVALID_OPTIMIZATION_STEP",
        message: `Optimization relation '${relation.id}' has no step.`,
        entityId: relation.id,
      });
    }
  }
  return errors;
}

/** Reports the relation that identifies an inconsistent optimization step. */
function invalidStep(optimizationStep: OptimizationStep): ValidationError {
  return {
    code: "INVALID_OPTIMIZATION_STEP",
    message: `Optimization step '${optimizationStep.changeRelationId}' has inconsistent states or transformation relation.`,
    entityId: optimizationStep.changeRelationId,
  };
}
