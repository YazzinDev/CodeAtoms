package dev.yazzin.backend.nand2tetris.application.port;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.CompiledMappingTestSuite;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult;
import java.util.List;

/** Runs compiled mapping programs with each test case's initial RAM and returns the values read from the CPU. */
public interface CpuEmulator {
    /** Starts each case with fresh RAM and stops before the extra instruction appended after the mapping. */
    List<CpuExecutionResult> execute(List<CompiledMappingTestSuite> testSuites);
}
