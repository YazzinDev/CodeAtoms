import type { CompilationTrace } from "../model/compilation/CompilationTrace";
import type { OptimizationStep } from "../model/compilation/OptimizationStep";
import type { FragmentId } from "../model/fragment/FragmentId";
import { RelationType } from "../model/relation/RelationType";
import type { Representation } from "../model/representation/Representation";
import { Stage } from "../model/representation/Stage";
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

  for (const optimizationStep of trace.optimizationSteps) {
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
    const sourceMatches = representations.every(
      (representation) => representation.sourceFile === optimizationStep.sourceFile,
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

  // A later optimized state must not remain after the recorded history ends.
  for (const representation of trace.representations) {
    // Shared and non-optimized representations are not part of a source history.
    if (!representation.sourceFile || !isOptimizedStage(representation.stage)) {
      continue;
    }
    const lastStep = previousBySource.get(representation.sourceFile);
    const lastAst = lastStep && representationById.get(lastStep.afterAst);
    const originalAst = trace.representations.find(
      (candidate) =>
        candidate.stage === Stage.AST && candidate.sourceFile === representation.sourceFile,
    );
    // Without steps, one optimized state can represent the unchanged source.
    const lastSequence = lastAst?.sequenceNumber ?? (originalAst && originalAst.sequenceNumber + 1);

    // A state beyond the last known sequence indicates a missing history step.
    if (lastSequence !== undefined && representation.sequenceNumber > lastSequence) {
      errors.push({
        code: "INVALID_OPTIMIZATION_STEP",
        message: `Optimization history ends before state '${representation.id}'.`,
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
    if (!representation.sourceFile || !isSourceStage(representation.stage)) {
      continue;
    }
    // Original AST and JACK each occur once, regardless of their sequence numbers.
    const sequence =
      representation.stage === Stage.AST || representation.stage === Stage.JACK
        ? 0
        : representation.sequenceNumber;
    const key = JSON.stringify([representation.sourceFile, representation.stage, sequence]);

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
  return errors;
}

/** Source state uniqueness does not apply to VM or shared representations. */
function isSourceStage(stage: Stage): boolean {
  return stage === Stage.JACK || stage === Stage.AST || isOptimizedStage(stage);
}

/** Optimized AST and JACK share one sequence per optimization. */
function isOptimizedStage(stage: Stage): boolean {
  return stage === Stage.OPTIMIZED_AST || stage === Stage.OPTIMIZED_JACK;
}

/** Original JACK and AST are the starting pair for a module's first step. */
function isOriginalPair(ast: Representation, jack: Representation): boolean {
  return ast.stage === Stage.AST && jack.stage === Stage.JACK;
}

/** Optimized AST and JACK twins share a state sequence number. */
function isOptimizedPair(ast: Representation, jack: Representation): boolean {
  return (
    ast.stage === Stage.OPTIMIZED_AST &&
    jack.stage === Stage.OPTIMIZED_JACK &&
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
