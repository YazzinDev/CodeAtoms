package dev.yazzin.backend.nand2tetris.domain.model.jack.symbol;

/** Distinguishes allocation, instance calls and class calls. */
public enum SubroutineKind {
    CONSTRUCTOR,
    FUNCTION,
    METHOD
}
