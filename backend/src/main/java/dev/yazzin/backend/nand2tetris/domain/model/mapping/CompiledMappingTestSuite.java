package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import java.util.List;
import lombok.NonNull;

/** Pairs a compiled mapping program and its entry address with the RAM cases executed by the CPU. */
public record CompiledMappingTestSuite(
        @NonNull RenderedBinaryProgram program,
        int entryProgramCounter,
        @NonNull List<MappingTestCase> cases) {
    /** Requires executable code and at least one case for every compiled program. */
    public CompiledMappingTestSuite {
        cases = List.copyOf(cases);
        if (cases.isEmpty()
                || entryProgramCounter < 0
                || entryProgramCounter >= program.instructions().size()) {
            throw new IllegalArgumentException("A compiled mapping suite needs cases and a valid entry address");
        }
    }
}
