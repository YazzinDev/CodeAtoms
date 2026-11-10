package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

/** Stores an integer literal after semantic range checking. */
public record IntegerLiteralNode(int literalValue) implements ExpressionNode {}
