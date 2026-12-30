package dev.yazzin.backend.nand2tetris.domain.model.jack.symbol;

import lombok.NonNull;

/** A Jack primitive, void return type or named class type. */
public record JackType(@NonNull String name) {
    public static final JackType INT = new JackType("int");
    public static final JackType CHAR = new JackType("char");
    public static final JackType BOOLEAN = new JackType("boolean");
    public static final JackType VOID = new JackType("void");

    /** Rejects empty type names before declarations enter symbol tables. */
    public JackType {
        if (name.isBlank()) {
            throw new IllegalArgumentException("name must not be blank");
        }
    }

    /** Distinguishes object receivers from primitive values and void. */
    public boolean isClassType() {
        return !equals(INT) && !equals(CHAR) && !equals(BOOLEAN) && !equals(VOID);
    }
}
