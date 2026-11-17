package dev.yazzin.backend.nand2tetris.application.service;

import dev.yazzin.backend.nand2tetris.application.port.CpuEmulator;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.VmHackMappingValidationProgramService;
import java.util.ArrayList;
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
        List<RenderedVmModule> testPrograms = vmHackMappingValidationProgramService.createTestPrograms(mapping);
        List<CompiledMappingTestSuite> testSuites = new ArrayList<>();
        for (RenderedVmModule testProgram : testPrograms) {
            CompiledMappingTestSuite testSuite = compileTestSuite(testProgram, mapping);
            testSuites.add(testSuite);
        }

        // All programs share one CPU process, with fresh RAM for every case.
        List<CpuExecutionResult> executions = cpuEmulator.execute(testSuites);
        String vmPattern = mapping.vm().strip();
        MappingValidationResult validationResult =
                vmHackMappingValidationProgramService.compareResults(vmPattern, testSuites, executions);
        return validationResult;
    }

    /** Compiles a VM test program and creates its test suite. */
    private CompiledMappingTestSuite compileTestSuite(RenderedVmModule testProgram, VmHackMapping mapping) {
        // Compile the mapping to Hack instructions.
        RenderedHackProgram mappingProgram = hackCompilerService.compileMapping(testProgram, mapping);

        // Prepare and compile the executable program.
        RenderedHackProgram executableProgram =
                vmHackMappingValidationProgramService.prepareExecutionProgram(testProgram, mappingProgram);
        RenderedBinaryProgram binaryProgram = compileBinaryProgram(executableProgram);

        // Create the test suite for the compiled program.
        CompiledMappingTestSuite testSuite =
                vmHackMappingValidationProgramService.createCompiledTestSuite(testProgram, binaryProgram);
        return testSuite;
    }

    /** Assembles the Hack test program and rejects output that does not fit in ROM. */
    private RenderedBinaryProgram compileBinaryProgram(RenderedHackProgram program) {
        BinaryCompilationResult compilationResult = binaryCompilerService.compile(program, CompilationObserver.NONE);
        RenderedBinaryProgram binaryProgram = switch (compilationResult) {
            case BinaryCompilationResult.Success success -> success.binaryProgram();
            case BinaryCompilationResult.RomLimitExceeded ignored ->
                throw new InvalidVmHackMappingException("The mapping exceeds the Hack ROM capacity.");
        };
        return binaryProgram;
    }
}
