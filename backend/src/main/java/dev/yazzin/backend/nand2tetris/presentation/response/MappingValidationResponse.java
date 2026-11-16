package dev.yazzin.backend.nand2tetris.presentation.response;

import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.MappingCaseResultDto;
import java.util.List;

/** Returns semantic validation status with the individual machine-state checks. */
public record MappingValidationResponse(String vmPattern, String status, List<MappingCaseResultDto> cases) {
    /** Retains the cases used to determine the response status. */
    public MappingValidationResponse {
        cases = List.copyOf(cases);
    }
}
