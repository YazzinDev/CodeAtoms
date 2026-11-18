package dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario;

import lombok.NonNull;

/** Represents a scenario number or a symbol resolved against the assembled test program. */
public sealed interface MappingScenarioValue {
    record Literal(int value) implements MappingScenarioValue {}

    record Symbol(@NonNull String name) implements MappingScenarioValue {}
}
