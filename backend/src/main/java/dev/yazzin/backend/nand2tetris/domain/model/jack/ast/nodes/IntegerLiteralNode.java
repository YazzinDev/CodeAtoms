package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

/** Stores an integer literal after semantic range checking. */
public record IntegerLiteralNode(int literalValue) implements ExpressionNode {}
