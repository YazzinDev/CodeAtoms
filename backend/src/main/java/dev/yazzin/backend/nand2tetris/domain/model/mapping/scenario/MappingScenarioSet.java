package dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario;

import java.util.List;
import lombok.NonNull;

/** Groups the fixed test programs selected for one normalized VM mapping pattern. */
public record MappingScenarioSet(
        @NonNull String pattern, @NonNull List<MappingScenario> programs) {
    /** Keeps the configured program order stable for execution and result reporting. */
    public MappingScenarioSet {
        programs = List.copyOf(programs);
    }
}
