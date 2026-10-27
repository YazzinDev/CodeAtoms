package dev.yazzin.backend.domain.observation.compiler;

import lombok.NonNull;

/**
 * Identifies consecutive instructions in one module. Includes startIndex and excludes
 * endIndexExclusive.
 */
public record VmInstructionRange(@NonNull String moduleName, int startIndex, int endIndexExclusive) {
    /** Requires a named module and a nonempty instruction range. */
    public VmInstructionRange {
        if (moduleName.isBlank() || startIndex < 0 || endIndexExclusive <= startIndex) {
            throw new IllegalArgumentException("Invalid VM instruction range");
        }
    }
}
