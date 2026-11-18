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
    /** Keeps the RAM comparisons stable and requires a successful run to have checked RAM. */
    public MappingCaseResult {
        ramChecks = List.copyOf(ramChecks);
        if (passed && ramChecks.stream().noneMatch(check -> check.expectedValue() != null)) {
            throw new IllegalArgumentException("A passing mapping case needs RAM checks");
        }
    }
}
