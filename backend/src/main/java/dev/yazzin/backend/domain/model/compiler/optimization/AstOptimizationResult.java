package dev.yazzin.backend.domain.model.compiler.optimization;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import java.util.ArrayList;
import java.util.List;
import lombok.NonNull;

/**
 * Holds the original class ASTs and ordered rule applications. The final classes feed JACK rendering and VM generation.
 */
public record AstOptimizationResult(
        @NonNull List<ClassNode> originalClassNodes,
        @NonNull List<AstOptimizationStep> steps) {
    /** Freezes the history and checks that every step starts from the current state of its module. */
    public AstOptimizationResult {
        originalClassNodes = List.copyOf(originalClassNodes);
        steps = List.copyOf(steps);
        applySteps(originalClassNodes, steps);
    }

    /** Represents a checked program with no rule applications and preserves its node identities. */
    public AstOptimizationResult(List<ClassNode> originalClassNodes) {
        this(originalClassNodes, List.of());
    }

    /** Selects the last state of each module while preserving the submitted class order. */
    public List<ClassNode> optimizedClassNodes() {
        return applySteps(originalClassNodes, steps);
    }

    /** Returns each class state needed for JACK rendering, keeping final classes first. */
    public List<ClassNode> classNodesForJackRendering() {
        List<ClassNode> finalClassNodes = optimizedClassNodes();
        if (steps.isEmpty()) {
            return finalClassNodes;
        }
        List<ClassNode> classStates = new ArrayList<>(finalClassNodes);
        for (AstOptimizationStep step : steps) {
            ClassNode state = step.optimizedClassNode();
            if (finalClassNodes.stream().noneMatch(finalClass -> finalClass == state)) {
                classStates.add(state);
            }
        }
        return List.copyOf(classStates);
    }

    /** Returns a new history so callers can keep earlier program states for comparison. */
    public AstOptimizationResult appendStep(@NonNull AstOptimizationStep step) {
        List<AstOptimizationStep> extendedSteps = new ArrayList<>(steps);
        extendedSteps.add(step);
        return new AstOptimizationResult(originalClassNodes, extendedSteps);
    }

    /** Uses node identity to reject steps taken from a different or outdated class snapshot. */
    private static List<ClassNode> applySteps(List<ClassNode> originalClassNodes, List<AstOptimizationStep> steps) {
        if (steps.isEmpty()) {
            return originalClassNodes;
        }
        List<ClassNode> finalClassNodes = new ArrayList<>(originalClassNodes);
        for (AstOptimizationStep step : steps) {
            int classIndex = findClassIndex(finalClassNodes, step.originalClassNode());
            finalClassNodes.set(classIndex, step.optimizedClassNode());
        }
        return List.copyOf(finalClassNodes);
    }

    /** Finds the exact current class rather than accepting an equal-looking snapshot from another step. */
    private static int findClassIndex(List<ClassNode> currentClassNodes, ClassNode originalClassNode) {
        for (int index = 0; index < currentClassNodes.size(); index++) {
            if (currentClassNodes.get(index) == originalClassNode) {
                return index;
            }
        }
        throw new IllegalArgumentException("the step must start from the current class AST");
    }
}
