package dev.yazzin.backend.nand2tetris.domain.model.jack.optimization;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import java.util.List;
import lombok.NonNull;

/** Stores one class before and after a rule application, with its changed roots and preserved node correspondences. */
public record AstOptimizationStep(
        @NonNull OptimizationRule rule,
        @NonNull String explanation,
        @NonNull ClassNode originalClassNode,
        @NonNull ClassNode optimizedClassNode,
        @NonNull AstRewrite rewrite,
        @NonNull List<AstNodeCorrespondence> nodeCorrespondences) {
    /** Keeps the explanation usable and the class identity stable for ordered module histories. */
    public AstOptimizationStep {
        if (explanation.isBlank()) {
            throw new IllegalArgumentException("explanation must not be blank");
        }
        if (!originalClassNode.name().equals(optimizedClassNode.name())) {
            throw new IllegalArgumentException("an optimization step must preserve the class name");
        }
        if (originalClassNode == optimizedClassNode) {
            throw new IllegalArgumentException("an optimization step must change the class AST");
        }
        nodeCorrespondences = List.copyOf(nodeCorrespondences);
    }
}
