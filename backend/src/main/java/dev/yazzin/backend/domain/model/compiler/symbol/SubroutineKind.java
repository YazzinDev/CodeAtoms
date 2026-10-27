package dev.yazzin.backend.domain.model.compiler.symbol;

/** Distinguishes allocation, instance calls and class calls. */
public enum SubroutineKind {
    CONSTRUCTOR,
    FUNCTION,
    METHOD
}
