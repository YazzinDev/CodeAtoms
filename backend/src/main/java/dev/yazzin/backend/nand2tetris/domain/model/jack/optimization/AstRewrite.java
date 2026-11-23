package dev.yazzin.backend.nand2tetris.domain.model.jack.optimization;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ExpressionNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.StatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.VariableDeclarationNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import java.util.List;
import lombok.NonNull;

/** Identifies a changed AST node and its replacement roots within a class. */
public sealed interface AstRewrite {
    /** Identifies the exact occurrence by object identity so equal nodes remain independent. */
    AstNode originalNode();

    /** Lists the replacement roots in order. An empty list marks a removal. */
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

    /** Removes one local or static declaration from its scope. */
    record VariableDeclarationRemoval(@NonNull VariableDeclarationNode originalNode) implements AstRewrite {
        /** Preserves object layouts and subroutine signatures. */
        public VariableDeclarationRemoval {
            VariableKind kind = originalNode.variableSymbol().kind();
            if (kind != VariableKind.LOCAL && kind != VariableKind.STATIC) {
                throw new IllegalArgumentException("only local and static declarations can be removed");
            }
        }

        /** Records the declaration as removed without a replacement. */
        @Override
        public List<VariableDeclarationNode> replacementNodes() {
            return List.of();
        }
    }
}
