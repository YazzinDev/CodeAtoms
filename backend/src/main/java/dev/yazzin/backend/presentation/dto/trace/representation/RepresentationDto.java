package dev.yazzin.backend.presentation.dto.trace.representation;

import dev.yazzin.backend.presentation.dto.trace.fragment.FragmentDto;
import dev.yazzin.backend.presentation.dto.trace.representation.content.RepresentationContentDto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record RepresentationDto(
        @Schema(description = "Representation identifier", example = "JACK_0") @NotNull
        String id,

        @Schema(description = "Compilation stage", example = "JACK") @NotBlank
        String stage,

        @Schema(description = "Display name of the representation", example = "Jack") @NotBlank
        String displayName,

        @Schema(description = "Position of the stage in the compilation", example = "0")
        int sequenceNumber,

        @Schema(description = "Text or tree content of the representation") @NotNull @Valid
        RepresentationContentDto content,

        @NotNull @Valid List<@NotNull FragmentDto> fragments,

        @NotNull List<@NotBlank String> sources) {
    public RepresentationDto {
        fragments = List.copyOf(fragments);
        sources = List.copyOf(sources);
    }
}
