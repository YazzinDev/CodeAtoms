package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import lombok.NonNull;

/** Operands preserve Jack's left-to-right grouping without constant folding. */
public record BinaryExpressionNode(
        @NonNull ExpressionNode left,
        @NonNull OperatorNode operator,
        @NonNull ExpressionNode right) implements ExpressionNode {}
