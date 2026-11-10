package dev.yazzin.backend.domain.model.nand2tetris.vm;

import java.util.List;
import lombok.NonNull;

/** One named VM module with ordered instructions and its own static-variable namespace. */
public record VmModule(@NonNull String moduleName, @NonNull List<VmInstruction> instructions) {
    /** Keeps module identity and instruction order stable for rendering and later linking. */
    public VmModule {
        if (moduleName.isBlank()) {
            throw new IllegalArgumentException("moduleName must not be blank");
        }
        instructions = List.copyOf(instructions);
    }
}
