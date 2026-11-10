package dev.yazzin.backend.shared.presentation.dto.trace.representation.content;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** Associates a fragment with a one-based text line. */
public record FragmentLineNumberMappingDto(
        @NotNull String fragmentId, @Positive int lineNumber) {}
