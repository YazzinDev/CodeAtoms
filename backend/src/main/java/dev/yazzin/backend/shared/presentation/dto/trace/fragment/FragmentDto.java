package dev.yazzin.backend.shared.presentation.dto.trace.fragment;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record FragmentDto(
        @Schema(description = "Fragment identifier", example = "J_0") @NotNull
        String id,

        @Schema(description = "Producer-defined fragment type", example = "CLASS") @NotBlank
        String type) {}
