package dev.yazzin.backend.shared.presentation.dto.trace.representation.content;

import io.swagger.v3.oas.annotations.media.Schema;

/** Serializes by payload shape, without Java class names or discriminator fields. */
@Schema(
        description = "Representation content is either text or a tree",
        oneOf = {TextContentDto.class, TreeContentDto.class})
public sealed interface RepresentationContentDto permits TextContentDto, TreeContentDto {}
