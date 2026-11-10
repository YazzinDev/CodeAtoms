package dev.yazzin.backend.shared.presentation.dto.trace.representation.content;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record TreeNodeDto(
        @Schema(description = "Identifier of the represented fragment", example = "A_1") @NotNull
        String fragmentId,

        @Schema(description = "Display label for the node", example = "Class Main") @NotNull
        String label,

        @Schema(description = "Child nodes in display order") @NotNull @Valid
        List<@NotNull TreeNodeDto> children) {
    public TreeNodeDto {
        children = List.copyOf(children);
    }
}
