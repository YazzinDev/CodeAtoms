package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import java.util.List;
import lombok.NonNull;

/** Stores the overall outcome and case results for one submitted VM mapping. */
public record MappingValidationResult(
        @NonNull String vmPattern, boolean passed, @NonNull List<MappingCaseResult> cases) {
    /** Requires at least one case so every outcome is backed by executed checks. */
    public MappingValidationResult {
        cases = List.copyOf(cases);
        if (cases.isEmpty()) {
            throw new IllegalArgumentException("Mapping validation requires at least one case");
        }
    }
}
