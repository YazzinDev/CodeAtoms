import type { CompilationTrace } from "../model/compilation/CompilationTrace";
import type { OptimizationStep } from "../model/compilation/OptimizationStep";
import type { FragmentId } from "../model/fragment/FragmentId";
import { RelationType } from "../model/relation/RelationType";
import type { Representation } from "../model/representation/Representation";
import { JackStage } from "../model/representation/JackStage";
import type { ValidationError } from "./TraceValidator";

/** Checks that optimization history points to its actual source states and relation. */
export function validateOptimizationSteps(
  trace: CompilationTrace,
  representationByFragmentId: ReadonlyMap<FragmentId, Representation>,
): ValidationError[] {
  // A source state must identify exactly one representation before steps can refer to it.
  const errors: ValidationError[] = validateSourceStates(trace.representations);

  // Resolve step references by ID without searching the trace for each step.
  const representationById = new Map(
    trace.representations.map((representation) => [representation.id, representation]),
  );
  const relationById = new Map(trace.relations.map((relation) => [relation.id, relation]));

  // Each source has its own history. Each transformation may belong to only one step.
  const previousBySource = new Map<string, OptimizationStep>();
  const usedRelations = new Set<string>();
  const optimizationResultRepresentationIds = new Set<string>();

  for (const optimizationStep of trace.optimizationSteps) {
    // Every resulting AST and JACK view must belong to a step.
    optimizationResultRepresentationIds.add(optimizationStep.afterAst);
    optimizationResultRepresentationIds.add(optimizationStep.afterJack);

    // Resolve the AST and JACK views before and after this optimization.
    const beforeAst = representationById.get(optimizationStep.beforeAst);
    const beforeJack = representationById.get(optimizationStep.beforeJack);
    const afterAst = representationById.get(optimizationStep.afterAst);
    const afterJack = representationById.get(optimizationStep.afterJack);
    const relation = relationById.get(optimizationStep.relationId);

    // The previous step is tracked separately for each submitted source file.
    const previousStep = previousBySource.get(optimizationStep.sourceFile);
    previousBySource.set(optimizationStep.sourceFile, optimizationStep);

    // Missing representations cannot be checked for stage, ownership or sequence.
    if (!beforeAst || !beforeJack || !afterAst || !afterJack) {
      errors.push(invalidStep(optimizationStep, "references an unknown representation"));
      continue;
    }

    // All four views must belong to the same source file as the optimization.
    const representations = [beforeAst, beforeJack, afterAst, afterJack];
    const sourceMatches = representations.every((representation) =>
      representation.sources.includes(optimizationStep.sourceFile),
    );
    // The first state can be original. Later states use matching optimized AST and JACK views.
    const beforeMatches =
      isOriginalPair(beforeAst, beforeJack) || isOptimizedPair(beforeAst, beforeJack);

    // The resulting views describe the next state and share its sequence number.
    const afterMatches =
      isOptimizedPair(afterAst, afterJack) &&
      afterAst.sequenceNumber === beforeAst.sequenceNumber + 1;
    // Consecutive steps must connect their before and after views without gaps.
    const historyMatches = previousStep
      ? previousStep.afterAst === beforeAst.id && previousStep.afterJack === beforeJack.id
      : isOriginalPair(beforeAst, beforeJack);
    // The relation must connect fragments from these AST states. Empty targets mean removal.
    const relationMatches =
      relation?.type === RelationType.OPTIMIZED_TO &&
      [...relation.sources].every(
        (fragmentId) => representationByFragmentId.get(fragmentId) === beforeAst,
      ) &&
      [...relation.targets].every(
        (fragmentId) => representationByFragmentId.get(fragmentId) === afterAst,
      );
    // One transformation relation cannot describe multiple optimization steps.
    const relationIsNew = !usedRelations.has(optimizationStep.relationId);
    usedRelations.add(optimizationStep.relationId);

    // A step is usable only when its states and transformation describe the same change.
    if (
      !sourceMatches ||
      !beforeMatches ||
      !afterMatches ||
      !historyMatches ||
      !relationMatches ||
      !relationIsNew
    ) {
      errors.push(
        invalidStep(optimizationStep, "has inconsistent states or transformation relation"),
      );
    }
  }

  // Every optimization relation needs a step so the history does not omit a change.
  for (const relation of trace.relations) {
    if (relation.type === RelationType.OPTIMIZED_TO && !usedRelations.has(relation.id)) {
      errors.push({
        code: "INVALID_OPTIMIZATION_STEP",
        message: `Optimization relation '${relation.id}' has no step.`,
        entityId: relation.id,
      });
    }
  }

  // Every optimized representation must be the result of a step.
  for (const representation of trace.representations) {
    // Other stages are not optimization results.
    if (!isOptimizedStage(representation.stage)) {
      continue;
    }
    // An unreferenced view has no recorded optimization step.
    if (!optimizationResultRepresentationIds.has(representation.id)) {
      errors.push({
        code: "INVALID_OPTIMIZATION_STEP",
        message: `Optimized representation '${representation.id}' has no optimization step.`,
        representationId: representation.id,
      });
    }
  }
  return errors;
}

/** Each source has one representation for a stage and sequence number. */
function validateSourceStates(representations: readonly Representation[]): ValidationError[] {
  const errors: ValidationError[] = [];
  const states = new Set<string>();
  for (const representation of representations) {
    // Only file-owned source stages identify AST and JACK states.
    if (!isSourceStage(representation.stage)) {
      continue;
    }
    // Original AST and JACK each occur once, regardless of their sequence numbers.
    const sequence =
      representation.stage === JackStage.AST || representation.stage === JackStage.JACK
        ? 0
        : representation.sequenceNumber;
    for (const sourceName of representation.sources) {
      const key = JSON.stringify([sourceName, representation.stage, sequence]);
      // Duplicate keys make a source state ambiguous.
      if (states.has(key)) {
        errors.push({
          code: "DUPLICATE_SOURCE_STATE",
          message: `Duplicate source state for representation '${representation.id}'.`,
          representationId: representation.id,
        });
      }
      states.add(key);
    }
  }
  return errors;
}

/** Source state uniqueness does not apply to VM or shared representations. */
function isSourceStage(stage: string): boolean {
  return stage === JackStage.JACK || stage === JackStage.AST || isOptimizedStage(stage);
}

/** Optimized AST and JACK share one sequence per optimization. */
function isOptimizedStage(stage: string): boolean {
  return stage === JackStage.OPTIMIZED_AST || stage === JackStage.OPTIMIZED_JACK;
}

/** Original JACK and AST are the starting pair for a module's first step. */
function isOriginalPair(ast: Representation, jack: Representation): boolean {
  return ast.stage === JackStage.AST && jack.stage === JackStage.JACK;
}

/** Optimized AST and JACK twins share a state sequence number. */
function isOptimizedPair(ast: Representation, jack: Representation): boolean {
  return (
    ast.stage === JackStage.OPTIMIZED_AST &&
    jack.stage === JackStage.OPTIMIZED_JACK &&
    ast.sequenceNumber === jack.sequenceNumber
  );
}

/** Reports the relation so malformed history can be identified. */
function invalidStep(optimizationStep: OptimizationStep, reason: string): ValidationError {
  return {
    code: "INVALID_OPTIMIZATION_STEP",
    message: `Optimization step '${optimizationStep.relationId}' ${reason}.`,
    entityId: optimizationStep.relationId,
  };
}
