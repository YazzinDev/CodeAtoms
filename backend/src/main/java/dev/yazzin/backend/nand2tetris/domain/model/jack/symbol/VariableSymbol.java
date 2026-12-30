package dev.yazzin.backend.nand2tetris.domain.model.jack.symbol;

import lombok.NonNull;

/** One declaration shared by AST declarations, reads, writes and object receivers. */
public record VariableSymbol(
        @NonNull String variableName,
        @NonNull JackType type,
        @NonNull VariableKind kind,
        int index) {
    /** Keeps names and segment indices usable for subsequent code generation. */
    public VariableSymbol {
        if (variableName.isBlank()) {
            throw new IllegalArgumentException("variableName must not be blank");
        }
        if (index < 0) {
            throw new IllegalArgumentException("index must not be negative");
        }
    }
}
