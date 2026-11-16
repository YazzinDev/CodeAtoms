package dev.yazzin.backend.nand2tetris.application.port;

import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import java.util.List;

/** Runs a binary program with each test case's initial RAM and returns the values read from the CPU. */
public interface CpuEmulator {
    /** Starts each case with fresh RAM and stops before the extra instruction appended after the mapping. */
    List<CpuExecutionResult> execute(RenderedBinaryProgram program, List<MappingTestCase> testCases);
}
