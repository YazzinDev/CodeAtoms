package dev.yazzin.backend.nand2tetris.application.service;

import dev.yazzin.backend.nand2tetris.application.port.CpuEmulator;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.VmHackMappingValidationProgramService;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Coordinates compilation, CPU execution and RAM comparisons for one submitted VM mapping. */
@RequiredArgsConstructor
public final class VmHackMappingValidationService {
    @NonNull
    private final HackCompilerService hackCompilerService;

    @NonNull
    private final BinaryCompilerService binaryCompilerService;

    @NonNull
    private final VmHackMappingValidationProgramService vmHackMappingValidationProgramService;

    @NonNull
    private final CpuEmulator cpuEmulator;

    /** Runs the submitted mapping's test suite and returns expected RAM values alongside actual CPU results. */
    public MappingValidationResult validate(VmHackMapping mapping) {
        // Keep the instruction under test and its expected behavior together.
        MappingTestSuite testSuite = vmHackMappingValidationProgramService.createTestSuite(mapping);

        // Compile one program shared by the suite's RAM cases.
        RenderedHackProgram mappingProgram = hackCompilerService.compileMapping(testSuite.vmModule(), mapping);
        RenderedHackProgram executableProgram =
                vmHackMappingValidationProgramService.appendExecutionBoundary(mappingProgram);
        RenderedBinaryProgram binaryProgram = compileBinaryProgram(executableProgram);

        // Execute the mapping with prepared RAM, then compare the observed values with the expected values.
        List<CpuExecutionResult> executions = cpuEmulator.execute(binaryProgram, testSuite.cases());
        // The extra instruction after the mapping marks where the CPU must stop before executing it.
        int expectedProgramCounter = binaryProgram.instructions().size() - 1;
        return vmHackMappingValidationProgramService.compareResults(
                mapping.vm().strip(), testSuite.cases(), executions, expectedProgramCounter);
    }

    /** Assembles the Hack test program and rejects output that does not fit in ROM. */
    private RenderedBinaryProgram compileBinaryProgram(RenderedHackProgram program) {
        return switch (binaryCompilerService.compile(program, CompilationObserver.NONE)) {
            case BinaryCompilationResult.Success success -> success.binaryProgram();
            case BinaryCompilationResult.RomLimitExceeded ignored ->
                throw new InvalidVmHackMappingException("The mapping exceeds the Hack ROM capacity.");
        };
    }
}
