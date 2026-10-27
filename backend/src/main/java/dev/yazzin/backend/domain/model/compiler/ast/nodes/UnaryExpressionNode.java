package dev.yazzin.backend.domain.model.compiler.ast.nodes;

import lombok.NonNull;

/** Arithmetic negation and bitwise not remain explicit operations. */
public record UnaryExpressionNode(
        @NonNull OperatorNode operator, @NonNull ExpressionNode operand) implements ExpressionNode {}
