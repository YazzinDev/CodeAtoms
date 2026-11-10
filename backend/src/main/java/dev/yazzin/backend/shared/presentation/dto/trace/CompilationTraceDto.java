package dev.yazzin.backend.shared.presentation.dto.trace;

import dev.yazzin.backend.shared.presentation.dto.trace.relation.RelationDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.RepresentationDto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record CompilationTraceDto(
        @Schema(description = "Compilation stages and their fragments") @NotNull @Valid
        List<@NotNull RepresentationDto> representations,

        @Schema(description = "Relations between fragments") @NotNull @Valid
        List<@NotNull RelationDto> relations,

        @Schema(description = "Ordered optimization history") @NotNull @Valid
        List<@NotNull OptimizationStepDto> optimizationSteps) {
    public CompilationTraceDto {
        representations = List.copyOf(representations);
        relations = List.copyOf(relations);
        optimizationSteps = List.copyOf(optimizationSteps);
    }
}
