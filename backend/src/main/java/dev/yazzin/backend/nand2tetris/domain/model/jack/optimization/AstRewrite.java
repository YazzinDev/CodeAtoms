package dev.yazzin.backend.nand2tetris.domain.model.jack.optimization;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ExpressionNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.StatementNode;
import java.util.List;
import lombok.NonNull;

/** Identifies one expression or statement occurrence and its replacement roots within a class AST. */
public sealed interface AstRewrite {
    /** Identifies the exact occurrence by object identity so equal expressions remain independent. */
    AstNode originalNode();

    /** Lists the new roots in execution order. An empty list means the selected statement is removed. */
    List<? extends AstNode> replacementNodes();

    /** Replaces an expression while retaining its enclosing statement and declarations. */
    record ExpressionReplacement(
            @NonNull ExpressionNode originalNode, @NonNull ExpressionNode replacementNode) implements AstRewrite {
        /** Exposes the expression root separately from any retained operands. */
        @Override
        public List<ExpressionNode> replacementNodes() {
            return List.of(replacementNode);
        }
    }

    /** Replaces a statement with zero or more statements, including a retained conditional body. */
    record StatementReplacement(
            @NonNull StatementNode originalNode, @NonNull List<StatementNode> replacementNodes) implements AstRewrite {
        /** Freezes statement order so later caller changes cannot alter the recorded transformation. */
        public StatementReplacement {
            replacementNodes = List.copyOf(replacementNodes);
        }
    }
}
