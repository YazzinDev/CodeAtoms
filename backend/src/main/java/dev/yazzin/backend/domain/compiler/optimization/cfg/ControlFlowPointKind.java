package dev.yazzin.backend.domain.compiler.optimization.cfg;

/** Defines the roles of program points. */
public enum ControlFlowPointKind {
    ENTRY,
    EXIT,
    STATEMENT,
    CONDITION
}
