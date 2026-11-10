package dev.yazzin.backend.shared.presentation.dto.trace.representation.content;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record FragmentTextMappingDto(
        @Schema(description = "Identifier of the mapped fragment", example = "J_0") @NotNull
        String fragmentId,

        @Schema(description = "Inclusive ranges belonging to the fragment") @NotNull @Valid
        List<@NotNull TextRangeDto> ranges) {
    public FragmentTextMappingDto {
        ranges = List.copyOf(ranges);
    }
}
