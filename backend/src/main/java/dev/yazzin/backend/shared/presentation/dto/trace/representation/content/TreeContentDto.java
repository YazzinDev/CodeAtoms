package dev.yazzin.backend.shared.presentation.dto.trace.representation.content;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record TreeContentDto(
        @Schema(description = "Root nodes of the representation tree") @NotNull @Valid
        List<@NotNull TreeNodeDto> roots) implements RepresentationContentDto {
    public TreeContentDto {
        roots = List.copyOf(roots);
    }
}
