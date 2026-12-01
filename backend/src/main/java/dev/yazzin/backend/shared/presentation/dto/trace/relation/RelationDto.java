package dev.yazzin.backend.shared.presentation.dto.trace.relation;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record RelationDto(
        @Schema(description = "Relation identifier", example = "R_0") @NotNull
        String id,

        @Schema(description = "Relationship between fragments", example = "MAPS_TO") @NotNull
        String type,

        @Schema(
                description = "Source fragment identifiers. Empty for an optimization insertion.",
                example = "[\"J_0\"]")
        @NotNull
        @Valid
        List<@NotNull String> sources,

        @Schema(description = "Target fragment identifiers. Empty for an optimization removal.", example = "[\"A_1\"]")
        @NotNull
        @Valid
        List<@NotNull String> targets) {
    public RelationDto {
        sources = List.copyOf(sources);
        targets = List.copyOf(targets);
    }
}
