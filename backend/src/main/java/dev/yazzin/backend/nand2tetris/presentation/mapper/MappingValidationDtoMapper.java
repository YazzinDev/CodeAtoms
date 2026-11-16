package dev.yazzin.backend.nand2tetris.presentation.mapper;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.*;
import dev.yazzin.backend.nand2tetris.presentation.response.MappingValidationResponse;
import org.mapstruct.Mapper;
import org.mapstruct.MappingConstants;
import org.mapstruct.ReportingPolicy;

/** Copies completed mapping outcomes and RAM comparisons into the API response. */
@Mapper(componentModel = MappingConstants.ComponentModel.SPRING, unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface MappingValidationDtoMapper {
    /** Converts the overall outcome and all case results into the validation API response. */
    MappingValidationResponse toApiDto(MappingValidationResult result);

    /** Converts one case's CPU result and RAM checks into the API format. */
    MappingCaseResultDto toApiDto(MappingCaseResult result);

    /** Converts a RAM cell's values and preserves null for results that are not checked. */
    RamValueCheckDto toApiDto(RamValueCheck check);
}
