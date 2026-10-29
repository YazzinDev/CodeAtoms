package dev.yazzin.backend.domain.service.optimization;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import java.util.List;
import lombok.NonNull;

/**
 * Returns checked class ASTs with an empty rule history for JACK rendering and VM generation.
 * No automatic optimization rules are configured.
 */
public final class AstOptimizationService {
    /** Keeps the same AST node objects and tells the observer that no nodes changed. */
    public AstOptimizationResult optimize(
            @NonNull List<ClassNode> checkedClassNodes, @NonNull CompilationObserver compilationObserver) {
        List<ClassNode> optimizedClassNodes = List.copyOf(checkedClassNodes);
        compilationObserver.astOptimizationUnchanged();
        return new AstOptimizationResult(optimizedClassNodes);
    }
}
