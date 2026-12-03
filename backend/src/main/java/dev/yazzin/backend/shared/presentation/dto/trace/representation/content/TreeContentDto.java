package dev.yazzin.backend.shared.presentation.dto.trace.representation.content;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

public record TreeContentDto(
        @Schema(description = "Root node of the representation tree") @NotNull @Valid
        TreeNodeDto root) implements RepresentationContentDto {}
