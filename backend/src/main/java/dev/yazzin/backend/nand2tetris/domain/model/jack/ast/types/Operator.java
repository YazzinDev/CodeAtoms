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
    NOT;

    /** Returns the JACK symbol for source text and optimization explanations. */
    public char symbol() {
        return switch (this) {
            case ADD -> '+';
            case SUBTRACT, NEGATE -> '-';
            case MULTIPLY -> '*';
            case DIVIDE -> '/';
            case AND -> '&';
            case OR -> '|';
            case LESS_THAN -> '<';
            case GREATER_THAN -> '>';
            case EQUAL -> '=';
            case NOT -> '~';
        };
    }
}
