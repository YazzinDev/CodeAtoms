package dev.yazzin.backend.presentation.dto.trace.fragment;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

public record FragmentDto(
        @Schema(description = "Fragment identifier", example = "J_0") @NotNull
        String id,

        @Schema(description = "Stage-specific fragment type", example = "CLASS") @NotNull
        String type) {}
