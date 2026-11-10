package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import lombok.NonNull;

/** Stores the string contents without Jack quote delimiters. */
public record StringLiteralNode(@NonNull String literalValue) implements ExpressionNode {}
