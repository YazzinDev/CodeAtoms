package dev.yazzin.backend.nand2tetris.presentation.mapper;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.*;
import dev.yazzin.backend.nand2tetris.presentation.response.MappingValidationResponse;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingConstants;
import org.mapstruct.ReportingPolicy;

/** Converts mapping validation results into the status and RAM comparisons returned by the API. */
@Mapper(componentModel = MappingConstants.ComponentModel.SPRING, unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface MappingValidationDtoMapper {
    /** Converts the overall status and all case results into the validation API response. */
    @Mapping(target = "status", expression = "java(result.status().name())")
    MappingValidationResponse toApiDto(MappingValidationResult result);

    /** Converts one case's CPU result and RAM checks into the API format. */
    @Mapping(target = "passed", expression = "java(result.passed())")
    MappingCaseResultDto toApiDto(MappingCaseResult result);

    /** Converts a RAM cell's values and preserves null for results that are not checked. */
    @Mapping(target = "passed", expression = "java(check.passed())")
    RamValueCheckDto toApiDto(RamValueCheck check);
}
