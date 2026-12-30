package dev.yazzin.backend.nand2tetris.domain.service.optimization;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods.ConstantFolding;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods.ConstantPropagation;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods.DeadAssignmentElimination;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods.UnreachableCodeElimination;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods.UnusedVariableElimination;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import lombok.NonNull;

/**
 * Optimizes checked class ASTs and records each transformation for tracing.
 */
public final class AstOptimizationService {
    private static final List<Map.Entry<OptimizationRule, Function<ClassNode, Optional<AstOptimizationStep>>>>
            ORDERED_RULES = List.of(
                    Map.entry(OptimizationRule.CONSTANT_FOLDING, new ConstantFolding()::foldFirst),
                    Map.entry(
                            OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
                            new UnreachableCodeElimination()::eliminateFirst),
                    Map.entry(OptimizationRule.CONSTANT_PROPAGATION, new ConstantPropagation()::propagateFirst),
                    Map.entry(
                            OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION,
                            new DeadAssignmentElimination()::eliminateFirst),
                    Map.entry(
                            OptimizationRule.UNUSED_VARIABLE_ELIMINATION,
                            new UnusedVariableElimination()::eliminateFirst));

    /** Optimizes checked class ASTs with the selected rules and records each transformation for tracing. */
    public AstOptimizationResult optimize(
            @NonNull List<ClassNode> checkedClassNodes,
            @NonNull Set<OptimizationRule> enabledOptimizationRules,
            @NonNull CompilationObserver compilationObserver) {
        AstOptimizationResult optimizationResult = new AstOptimizationResult(checkedClassNodes);
        List<Function<ClassNode, Optional<AstOptimizationStep>>> optimizationRules =
                selectEnabledOptimizationRules(enabledOptimizationRules);

        // Restart rule selection on the new AST after every successful rewrite.
        for (ClassNode classNodeToOptimize : checkedClassNodes) {
            Optional<AstOptimizationStep> nextStep = findNextOptimization(classNodeToOptimize, optimizationRules);
            while (nextStep.isPresent()) {
                AstOptimizationStep optimizationStep = nextStep.orElseThrow();
                optimizationResult = optimizationResult.appendStep(optimizationStep);
                nextStep = findNextOptimization(optimizationStep.optimizedClassNode(), optimizationRules);
            }
        }

        // Only changed programs need fragment trees for optimized states.
        if (optimizationResult.steps().isEmpty()) {
            compilationObserver.unchangedAstOptimizationObserved();
        } else {
            compilationObserver.astOptimizationsApplied(optimizationResult);
        }
        return optimizationResult;
    }

    /** Keeps rule priority stable when selection restarts after each change. */
    private List<Function<ClassNode, Optional<AstOptimizationStep>>> selectEnabledOptimizationRules(
            Set<OptimizationRule> enabledOptimizationRules) {
        return ORDERED_RULES.stream()
                .filter(rule -> enabledOptimizationRules.contains(rule.getKey()))
                .map(Map.Entry::getValue)
                .toList();
    }

    /** Uses the first applicable rule so every change gets its own ordered history step. */
    private Optional<AstOptimizationStep> findNextOptimization(
            ClassNode classNodeToOptimize, List<Function<ClassNode, Optional<AstOptimizationStep>>> optimizationRules) {
        for (Function<ClassNode, Optional<AstOptimizationStep>> optimizationRule : optimizationRules) {
            Optional<AstOptimizationStep> optimizationStep = optimizationRule.apply(classNodeToOptimize);
            if (optimizationStep.isPresent()) {
                return optimizationStep;
            }
        }
        return Optional.empty();
    }
}
