package dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping;

import java.util.List;

/** Contains one case's starting RAM, value comparisons and execution details for the API response. */
public record MappingCaseResultDto(
        String name,
        boolean passed,
        String stopReason,
        int expectedProgramCounter,
        int actualProgramCounter,
        int executedCycles,
        List<RamValueCheckDto> ramChecks) {
    /** Keeps the returned observations stable while the response is serialized. */
    public MappingCaseResultDto {
        ramChecks = List.copyOf(ramChecks);
    }
}
