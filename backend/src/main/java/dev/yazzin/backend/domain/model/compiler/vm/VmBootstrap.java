package dev.yazzin.backend.domain.model.compiler.vm;

import lombok.NonNull;

/** Program startup as VM instructions plus the stack address needed before the first call. */
public record VmBootstrap(int initialStackPointer, @NonNull RenderedVmModule module) {
    /** The stack address must fit the target machine's address operand. */
    public VmBootstrap {
        if (initialStackPointer < 0 || initialStackPointer > 32767)
            throw new IllegalArgumentException("Initial stack pointer must be between 0 and 32767");
    }
}
