package dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario;

import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import java.util.List;
import lombok.NonNull;

/** Supplies a VM test program, its reserved RAM symbols and its RAM cases. */
public record MappingScenario(
        @NonNull VmModule module,
        @NonNull List<String> staticSymbols,
        @NonNull List<MappingCaseDefinition> cases) {
    /** Keeps the test program's setup stable and requires an instruction and at least one case. */
    public MappingScenario {
        staticSymbols = List.copyOf(staticSymbols);
        cases = List.copyOf(cases);
        if (module.instructions().isEmpty() || cases.isEmpty()) {
            throw new IllegalArgumentException("A mapping scenario needs an instruction and at least one case");
        }
    }
}
