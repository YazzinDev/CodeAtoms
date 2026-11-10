package dev.yazzin.backend.shared.presentation.dto.trace.representation.content;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record TextContentDto(
        @Schema(description = "Complete text of the representation", example = "class Main {}") @NotNull
        String text,

        @Schema(description = "Text ranges associated with fragments") @NotNull @Valid
        List<@NotNull FragmentTextMappingDto> fragmentTextMappings,

        @Schema(description = "Line numbers associated with fragments") @NotNull @Valid
        List<@NotNull FragmentLineNumberMappingDto> lineNumberMappings,

        @Schema(description = "Syntax identifier for text highlighting", example = "jack")
        String syntax)
        implements RepresentationContentDto {
    public TextContentDto {
        fragmentTextMappings = List.copyOf(fragmentTextMappings);
        lineNumberMappings = List.copyOf(lineNumberMappings);
    }
}
