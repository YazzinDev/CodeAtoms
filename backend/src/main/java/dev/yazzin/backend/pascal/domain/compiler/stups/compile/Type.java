package dev.yazzin.backend.pascal.domain.compiler.stups.compile;

public enum Type {
    INTEGER,
    DOUBLE,
    BOOLEAN,
    STRING,
    VOID,
    ERROR;

    public boolean isCompatibleWith(Type other) {
        if (this == other) return true;
        if (this == DOUBLE && other == INTEGER) return true;
        return false;
    }
}
