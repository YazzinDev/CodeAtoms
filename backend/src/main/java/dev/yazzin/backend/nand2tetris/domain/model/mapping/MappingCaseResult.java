package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import java.util.List;
import lombok.NonNull;

/** Stores one case's outcome, RAM comparisons and CPU execution details. */
public record MappingCaseResult(
        @NonNull String name,
        boolean passed,
        @NonNull CpuExecutionResult.StopReason stopReason,
        int expectedProgramCounter,
        int actualProgramCounter,
        int executedCycles,
        @NonNull List<RamValueCheck> ramChecks) {
    /** Copies the RAM comparisons and requires at least one cell with an expected value. */
    public MappingCaseResult {
        ramChecks = List.copyOf(ramChecks);
        if (ramChecks.stream().noneMatch(check -> check.expectedValue() != null)) {
            throw new IllegalArgumentException("A mapping case needs RAM checks");
        }
    }
}
