package dev.yazzin.backend.domain.service.optimization;

import dev.yazzin.backend.domain.compiler.optimization.methods.ConstantFolding;
import dev.yazzin.backend.domain.compiler.optimization.methods.ConstantPropagation;
import dev.yazzin.backend.domain.compiler.optimization.methods.DeadAssignmentElimination;
import dev.yazzin.backend.domain.compiler.optimization.methods.DeadCodeElimination;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationStep;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import lombok.NonNull;

/**
 * Optimizes checked class ASTs and records each transformation for tracing.
 */
public final class AstOptimizationService {
    /** Applies one rule at a time so each resulting class remains available as a trace state. */
    public AstOptimizationResult optimize(
            @NonNull List<ClassNode> checkedClassNodes, @NonNull CompilationObserver compilationObserver) {
        AstOptimizationResult optimizationResult = new AstOptimizationResult(checkedClassNodes);
        List<Function<ClassNode, Optional<AstOptimizationStep>>> optimizationRules = createOptimizationRules();
        // For each class...
        for (ClassNode classNodeToOptimize : checkedClassNodes) {
            while (true) {
                Optional<AstOptimizationStep> nextStep = findNextOptimization(classNodeToOptimize, optimizationRules);
                if (nextStep.isEmpty()) {
                    break;
                }
                AstOptimizationStep optimizationStep = nextStep.orElseThrow();
                optimizationResult = optimizationResult.appendStep(optimizationStep);
                classNodeToOptimize = optimizationStep.optimizedClassNode();
            }
        }
        if (optimizationResult.steps().isEmpty()) {
            compilationObserver.unchangedAstOptimizationObserved();
        } else {
            compilationObserver.astOptimizationsApplied(optimizationResult);
        }
        return optimizationResult;
    }

    /** Keeps rule priority stable when selection restarts after each change. */
    private List<Function<ClassNode, Optional<AstOptimizationStep>>> createOptimizationRules() {
        ConstantFolding constantFolding = new ConstantFolding();
        DeadCodeElimination deadCodeElimination = new DeadCodeElimination();
        ConstantPropagation constantPropagation = new ConstantPropagation();
        DeadAssignmentElimination deadAssignmentElimination = new DeadAssignmentElimination();
        return List.of(
                constantFolding::foldFirst,
                deadCodeElimination::eliminateFirst,
                constantPropagation::propagateFirst,
                deadAssignmentElimination::eliminateFirst);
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
