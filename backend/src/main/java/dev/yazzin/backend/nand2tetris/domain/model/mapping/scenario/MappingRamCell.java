package dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario;

import lombok.NonNull;

/** Describes one observed RAM cell with literal values or assembler address references. Null means no final constraint. */
public record MappingRamCell(
        @NonNull MappingScenarioValue address,
        @NonNull MappingScenarioValue initialValue,
        MappingScenarioValue expectedValue) {}
