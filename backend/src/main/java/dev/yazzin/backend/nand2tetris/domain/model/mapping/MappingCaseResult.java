package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import java.util.List;
import lombok.NonNull;

/** Contains one case's initial RAM, expected and actual values, and CPU stopping information. */
public record MappingCaseResult(
        @NonNull String name,
        @NonNull CpuExecutionResult.StopReason stopReason,
        int expectedProgramCounter,
        int actualProgramCounter,
        int executedCycles,
        @NonNull List<RamValueCheck> ramChecks) {
    /** Retains the checks used to decide this case's result. */
    public MappingCaseResult {
        ramChecks = List.copyOf(ramChecks);
        if (ramChecks.stream().noneMatch(check -> check.expectedValue() != null)) {
            throw new IllegalArgumentException("A mapping case needs RAM checks");
        }
    }

    /** Passes only if the CPU reaches the expected stop address and every checked RAM value matches. */
    public boolean passed() {
        return stopReason == CpuExecutionResult.StopReason.COMPLETED
                && actualProgramCounter == expectedProgramCounter
                && ramChecks.stream()
                        .filter(check -> check.expectedValue() != null)
                        .allMatch(RamValueCheck::passed);
    }
}
