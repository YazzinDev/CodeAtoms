package dev.yazzin.backend.domain.model.nand2tetris.jack.optimization;

import dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes.ClassNode;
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
        resolveFinalClassNodes(originalClassNodes, steps);
    }

    /** Represents a checked program with no rule applications and preserves its node identities. */
    public AstOptimizationResult(List<ClassNode> originalClassNodes) {
        this(originalClassNodes, List.of());
    }

    /** Returns the final AST for each class. Unchanged classes keep their original AST. */
    public List<ClassNode> finalClassNodes() {
        return resolveFinalClassNodes(originalClassNodes, steps);
    }

    /** Returns the changed class states that need optimized JACK representations. */
    public List<ClassNode> classNodesForJackRendering() {
        return steps.stream().map(AstOptimizationStep::optimizedClassNode).toList();
    }

    /** Returns a new history so callers can keep earlier program states for comparison. */
    public AstOptimizationResult appendStep(@NonNull AstOptimizationStep step) {
        List<AstOptimizationStep> extendedSteps = new ArrayList<>(steps);
        extendedSteps.add(step);
        return new AstOptimizationResult(originalClassNodes, extendedSteps);
    }

    /** Applies steps to the original classes in order and preserves unchanged classes. */
    private static List<ClassNode> resolveFinalClassNodes(
            List<ClassNode> originalClassNodes, List<AstOptimizationStep> steps) {
        // Without steps, the original ASTs remain the final ASTs.
        if (steps.isEmpty()) {
            return originalClassNodes;
        }

        // Start with every original class so classes without changes remain in the result.
        List<ClassNode> finalClassNodes = new ArrayList<>(originalClassNodes);
        for (AstOptimizationStep step : steps) {
            // Replace the exact current AST with the result of this step.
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
