package dev.yazzin.backend.nand2tetris.domain.model.jack.symbol;

import java.util.List;
import lombok.NonNull;

/** A declared signature shared by the subroutine declaration and all resolved calls. */
public record SubroutineSymbol(
        @NonNull String className,
        @NonNull String subroutineName,
        @NonNull SubroutineKind kind,
        @NonNull JackType returnType,
        @NonNull List<JackType> parameterTypes) {
    /** Freezes explicit parameter types. The implicit method receiver is not a source parameter. */
    public SubroutineSymbol {
        if (className.isBlank() || subroutineName.isBlank()) {
            throw new IllegalArgumentException("className and subroutineName must not be blank");
        }
        parameterTypes = List.copyOf(parameterTypes);
    }

    /** Forms the class-qualified call target used by Jack and the VM. */
    public String qualifiedName() {
        return className + "." + subroutineName;
    }
}
