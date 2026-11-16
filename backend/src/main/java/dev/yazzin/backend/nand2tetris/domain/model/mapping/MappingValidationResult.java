package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import java.util.List;
import lombok.NonNull;

/** Contains all semantic case results for one submitted VM mapping. */
public record MappingValidationResult(
        @NonNull String vmPattern, @NonNull List<MappingCaseResult> cases) {
    /** Requires at least one case so an empty result cannot be reported as PASSED. */
    public MappingValidationResult {
        cases = List.copyOf(cases);
        if (cases.isEmpty()) {
            throw new IllegalArgumentException("Mapping validation requires at least one case");
        }
    }

    /** Returns PASSED only when every case passes its RAM and completion checks. */
    public Status status() {
        return cases.stream().allMatch(MappingCaseResult::passed) ? Status.PASSED : Status.FAILED;
    }

    public enum Status {
        PASSED,
        FAILED
    }
}
