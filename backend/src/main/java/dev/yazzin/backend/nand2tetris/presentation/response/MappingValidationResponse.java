package dev.yazzin.backend.nand2tetris.presentation.response;

import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.MappingCaseResultDto;
import java.util.List;

/** Returns the overall outcome with the individual RAM and execution checks. */
public record MappingValidationResponse(String vmPattern, boolean passed, List<MappingCaseResultDto> cases) {
    /** Keeps the returned case results stable while the response is serialized. */
    public MappingValidationResponse {
        cases = List.copyOf(cases);
    }
}
