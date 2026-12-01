package dev.yazzin.backend.shared.presentation.dto.trace;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

/** Describes one optimization and its representations in the compilation trace. */
public record OptimizationStepDto(
        @Schema(
                allowableValues = {
                    "CONSTANT_FOLDING",
                    "UNREACHABLE_CODE_ELIMINATION",
                    "CONSTANT_PROPAGATION",
                    "DEAD_ASSIGNMENT_ELIMINATION",
                    "UNUSED_VARIABLE_ELIMINATION"
                })
        @NotBlank
        String rule,

        @NotBlank String explanation,
        @NotBlank String sourceFile,
        @NotEmpty List<@NotBlank String> beforeRepresentationIds,
        @NotEmpty List<@NotBlank String> afterRepresentationIds,
        @NotBlank String changeRelationId) {
    public OptimizationStepDto {
        beforeRepresentationIds = List.copyOf(beforeRepresentationIds);
        afterRepresentationIds = List.copyOf(afterRepresentationIds);
    }
}
