package dev.yazzin.backend.domain.model.compiler.optimization;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import java.util.List;
import lombok.NonNull;

/**
 * Holds the final class ASTs used to render JACK and generate VM code.
 * This temporary result does not contain the individual optimization steps.
 * TODO: Save the AST after each change, the rule that made the change, and the links between nodes before and after it.
 * Keep the steps in execution order. Each step needs its own AST and JACK representations.
 * Only the final AST is used to generate VM code.
 */
public record AstOptimizationResult(@NonNull List<ClassNode> optimizedClassNodes) {
    /** Copies the class list so the caller cannot change it while rendering or VM generation uses it. */
    public AstOptimizationResult {
        optimizedClassNodes = List.copyOf(optimizedClassNodes);
    }
}
