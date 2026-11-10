package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import lombok.NonNull;

/** Arithmetic negation and bitwise not remain explicit operations. */
public record UnaryExpressionNode(
        @NonNull OperatorNode operator, @NonNull ExpressionNode operand) implements ExpressionNode {}
