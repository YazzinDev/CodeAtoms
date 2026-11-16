package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import java.util.List;
import lombok.NonNull;

/** Pairs one VM test program with the RAM cases used to validate its submitted mapping. */
public record MappingTestSuite(
        @NonNull RenderedVmModule vmModule, @NonNull List<MappingTestCase> cases) {
    /** Keeps the cases immutable and requires a comparison for every validation run. */
    public MappingTestSuite {
        cases = List.copyOf(cases);
        if (cases.isEmpty()) {
            throw new IllegalArgumentException("A mapping test suite needs at least one case");
        }
    }
}
