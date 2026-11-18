package dev.yazzin.backend.nand2tetris.application.port;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.CompiledMappingTestSuite;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult;
import java.util.List;

/** Runs compiled mapping programs with each test case's initial RAM and returns the values read from the CPU. */
public interface CpuEmulator {
    /** Starts each case with fresh RAM and returns results through the first failed case. */
    List<CpuExecutionResult> execute(List<CompiledMappingTestSuite> testSuites);
}
