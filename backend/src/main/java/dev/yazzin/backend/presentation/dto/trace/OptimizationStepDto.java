package dev.yazzin.backend.presentation.dto.trace;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

/** Describes one optimization and its representations in the compilation trace. */
public record OptimizationStepDto(
        @Schema(
                allowableValues = {
                    "CONSTANT_FOLDING",
                    "UNREACHABLE_CODE_ELIMINATION",
                    "CONSTANT_PROPAGATION",
                    "DEAD_ASSIGNMENT_ELIMINATION"
                })
        @NotBlank
        String rule,

        @NotBlank String explanation,
        @NotBlank String sourceFile,
        @NotBlank String beforeAst,
        @NotBlank String beforeJack,
        @NotBlank String afterAst,
        @NotBlank String afterJack,
        @NotBlank String relationId) {}
