package dev.yazzin.backend.domain.model.compiler.symbol;

/** Determines the VM storage segment independently of the variable's declared type. */
public enum VariableKind {
    STATIC,
    FIELD,
    ARGUMENT,
    LOCAL
}
