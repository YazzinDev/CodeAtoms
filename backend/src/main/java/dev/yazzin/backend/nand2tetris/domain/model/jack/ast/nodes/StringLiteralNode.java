package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import lombok.NonNull;

/** Stores the string contents without Jack quote delimiters. */
public record StringLiteralNode(@NonNull String literalValue) implements ExpressionNode {}
