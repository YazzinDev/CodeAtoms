package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types;

/** Jack operations preserve left-to-right binary grouping and distinguish unary operators. */
public enum Operator {
    ADD,
    SUBTRACT,
    MULTIPLY,
    DIVIDE,
    AND,
    OR,
    LESS_THAN,
    GREATER_THAN,
    EQUAL,
    NEGATE,
    NOT
}
