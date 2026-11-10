package dev.yazzin.backend.domain.model.nand2tetris.vm;

import lombok.NonNull;

/** Program startup as VM instructions plus the stack address needed before the first call. */
public record VmBootstrap(@NonNull RenderedVmModule module) {
    /** The VM stack begins at RAM address 256 before the first call. */
    public static final int INITIAL_STACK_POINTER = 256;
}
