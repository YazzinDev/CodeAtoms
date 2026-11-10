package dev.yazzin.backend.shared.presentation.dto.trace.representation.content;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.PositiveOrZero;

public record TextRangeDto(
        @Schema(description = "Inclusive start offset in UTF-16 code units", example = "0") @PositiveOrZero
        int startOffset,

        @Schema(description = "Inclusive end offset in UTF-16 code units", example = "12") @PositiveOrZero
        int endOffset) {}
