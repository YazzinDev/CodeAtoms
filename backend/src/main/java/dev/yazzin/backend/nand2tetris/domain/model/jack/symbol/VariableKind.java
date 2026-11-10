package dev.yazzin.backend.nand2tetris.domain.model.jack.symbol;

/** Determines the VM storage segment independently of the variable's declared type. */
public enum VariableKind {
    STATIC,
    FIELD,
    ARGUMENT,
    LOCAL
}
