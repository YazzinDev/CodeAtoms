package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import lombok.NonNull;

/** Retains the loop condition and body in execution order. */
public record WhileStatementNode(
        @NonNull ExpressionNode condition, @NonNull StatementBlockNode body) implements StatementNode {}
