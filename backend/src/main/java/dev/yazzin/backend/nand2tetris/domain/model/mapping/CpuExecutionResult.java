package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import java.util.Map;
import lombok.NonNull;

/** Reports where one CPU execution stopped and the requested RAM contents. */
public record CpuExecutionResult(
        @NonNull StopReason stopReason,
        int programCounter,
        int executedCycles,
        @NonNull Map<Integer, Integer> ramValues) {
    /** Protects observed RAM from changes after execution. */
    public CpuExecutionResult {
        ramValues = Map.copyOf(ramValues);
        if (programCounter < 0 || executedCycles < 0) {
            throw new IllegalArgumentException("CPU position and cycle count must be nonnegative");
        }
    }

    public enum StopReason {
        COMPLETED,
        CYCLE_LIMIT_EXCEEDED,
        INVALID_PC,
        PROGRAM_ERROR
    }
}
