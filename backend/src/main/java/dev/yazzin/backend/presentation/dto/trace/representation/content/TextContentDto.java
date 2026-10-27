package dev.yazzin.backend.presentation.dto.trace.representation.content;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record TextContentDto(
        @Schema(description = "Complete text of the representation", example = "class Main {}") @NotNull
        String text,

        @Schema(description = "Text ranges associated with fragments") @NotNull @Valid
        List<@NotNull FragmentTextMappingDto> fragmentMappings)
        implements RepresentationContentDto {
    public TextContentDto {
        fragmentMappings = List.copyOf(fragmentMappings);
    }
}
