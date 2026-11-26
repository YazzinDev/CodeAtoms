package dev.yazzin.backend.nand2tetris.infrastructure.emulator;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorExecutionException;
import dev.yazzin.backend.nand2tetris.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CompiledMappingTestSuite;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackTextRenderingService;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("hack-runtime")
@DisplayName("In-memory Nand2Tetris CPU execution")
class Nand2TetrisCpuEmulatorTest {
    @Test
    @DisplayName("Each case can reach the exit on its 10,000th tick")
    void allowsTheFullCycleBudgetForEachCase() {
        List<BinaryInstruction> instructions = Collections.nCopies(10_001, new BinaryInstruction(0));
        RenderedBinaryProgram program = new RenderedBinaryProgram(
                instructions, "0000000000000000\n".repeat(instructions.size()), Map.of(), Map.of());
        MappingTestCase first = new MappingTestCase("first", Map.of(0, 1), Map.of(0, 1));
        MappingTestCase second = new MappingTestCase("second", Map.of(0, 2), Map.of(0, 2));
        CompiledMappingTestSuite suite = new CompiledMappingTestSuite(program, 0, List.of(first, second));

        List<CpuExecutionResult> results = new Nand2TetrisCpuEmulator().execute(List.of(suite));

        assertThat(results).hasSize(2).allSatisfy(result -> {
            assertThat(result.stopReason()).isEqualTo(CpuExecutionResult.StopReason.COMPLETED);
            assertThat(result.executedCycles()).isEqualTo(10_000);
        });
    }

    @Test
    @DisplayName("An invalid memory access stops execution before the next case")
    void stopsAfterProgramError() {
        // Arrange
        Nand2TetrisCpuEmulator emulator = new Nand2TetrisCpuEmulator();
        HackInstruction pointerReference = new HackInstruction.Address("1");
        HackInstruction loadAddress = new HackInstruction.Compute("A", "M", "");
        HackInstruction readMemory = new HackInstruction.Compute("D", "M", "");
        HackInstruction stoppingInstruction = new HackInstruction.Address("0");
        List<HackInstruction> instructions = List.of(pointerReference, loadAddress, readMemory, stoppingInstruction);
        HackTextRenderingService hackTextRenderingService = new HackTextRenderingService();
        RenderedHackProgram hackProgram =
                hackTextRenderingService.render(instructions, false, CompilationObserver.NONE);
        BinaryCompiler binaryCompiler = new BinaryCompiler();
        BinaryTextRenderingService binaryTextRenderingService = new BinaryTextRenderingService();
        BinaryCompilerService binaryCompilerService =
                new BinaryCompilerService(binaryCompiler, binaryTextRenderingService);
        BinaryCompilationResult.Success compilationResult =
                (BinaryCompilationResult.Success) binaryCompilerService.compile(hackProgram, CompilationObserver.NONE);
        RenderedBinaryProgram binaryProgram = compilationResult.binaryProgram();
        MappingTestCase invalidCase = new MappingTestCase("invalid-address", Map.of(1, -1), Map.of(1, -1));
        MappingTestCase validCase = new MappingTestCase("valid-address", Map.of(1, 5, 5, 99), Map.of(1, 5, 5, 99));
        List<MappingTestCase> testCases = List.of(invalidCase, validCase);
        CompiledMappingTestSuite testSuite = new CompiledMappingTestSuite(binaryProgram, 0, testCases);
        List<CompiledMappingTestSuite> testSuites = List.of(testSuite);

        // Act
        List<CpuExecutionResult> executions = emulator.execute(testSuites);

        // Assert
        assertThat(executions).singleElement().satisfies(execution -> {
            assertThat(execution.stopReason()).isEqualTo(CpuExecutionResult.StopReason.PROGRAM_ERROR);
            assertThat(execution.executedCycles()).isEqualTo(2);
            assertThat(execution.ramValues()).isEmpty();
        });
    }

    @Test
    @DisplayName("A RAM mismatch stops subsequent reads and cases")
    void stopsAtTheFirstRamMismatch() {
        // Arrange
        Nand2TetrisCpuEmulator emulator = new Nand2TetrisCpuEmulator();
        RenderedBinaryProgram binaryProgram =
                new RenderedBinaryProgram(List.of(new BinaryInstruction(0)), "0000000000000000", Map.of(), Map.of());
        Map<Integer, Integer> initialRam = new LinkedHashMap<>();
        for (int address = 0; address < 41; address++) {
            initialRam.put(address, 0);
        }
        Map<Integer, Integer> incorrectExpectedRam = Map.of(20, 1, 40, 1);
        MappingTestCase passingCase = new MappingTestCase("passing", initialRam, initialRam);
        MappingTestCase failedCase = new MappingTestCase("failed", initialRam, incorrectExpectedRam);
        CompiledMappingTestSuite testSuite =
                new CompiledMappingTestSuite(binaryProgram, 0, List.of(passingCase, failedCase, passingCase));

        // Act
        List<CpuExecutionResult> executions = emulator.execute(List.of(testSuite));

        // Assert
        assertThat(executions).hasSize(2);
        assertThat(executions.getFirst().ramValues()).hasSize(41);
        assertThat(executions.getLast().ramValues()).containsEntry(20, 0).doesNotContainKey(40);
    }

    @Test
    @DisplayName("Each case receives fresh RAM and its own initial values")
    void resetsRamBetweenCases() {
        // Arrange
        Nand2TetrisCpuEmulator emulator = new Nand2TetrisCpuEmulator();
        RenderedBinaryProgram binaryProgram = createRamResetProbe();
        MappingTestCase firstCase = new MappingTestCase(
                "first-run",
                Map.of(0, 258, 1, -1, 2, -1, 3, -1, 4, -1, 5, -1, 6, -1, 7, -1),
                Map.of(1, 258, 2, 0, 3, 0, 4, 0, 5, 0, 6, 0, 7, 0));
        MappingTestCase secondCase = new MappingTestCase(
                "second-run",
                Map.of(0, 402, 1, -2, 2, -2, 3, -2, 4, -2, 5, -2, 6, -2, 7, -2),
                Map.of(1, 402, 2, 0, 3, 0, 4, 0, 5, 0, 6, 0, 7, 0));

        // Act
        List<CpuExecutionResult> executions = emulator.execute(
                List.of(new CompiledMappingTestSuite(binaryProgram, 0, List.of(firstCase, secondCase))));

        // Assert
        assertThat(executions).hasSize(2).allSatisfy(execution -> {
            assertThat(execution.stopReason()).isEqualTo(CpuExecutionResult.StopReason.COMPLETED);
            assertThat(execution.programCounter()).isEqualTo(42);
            assertThat(execution.executedCycles()).isEqualTo(42);
        });
        assertThat(executions)
                .extracting(CpuExecutionResult::ramValues)
                .containsExactly(
                        Map.of(0, 1, 1, 258, 2, 0, 3, 0, 4, 0, 5, 0, 6, 0, 7, 0),
                        Map.of(0, 1, 1, 402, 2, 0, 3, 0, 4, 0, 5, 0, 6, 0, 7, 0));
    }

    @Test
    @DisplayName("Interrupted requests stop CPU execution and preserve the interrupt flag")
    void cancelsExecutionAndPreservesInterrupt() {
        // Arrange
        Nand2TetrisCpuEmulator emulator = new Nand2TetrisCpuEmulator();
        RenderedBinaryProgram binaryProgram =
                new RenderedBinaryProgram(List.of(new BinaryInstruction(0)), "0000000000000000", Map.of(), Map.of());
        MappingTestCase testCase = new MappingTestCase("observation", Map.of(0, 258), Map.of(0, 258));

        // Act
        // Assert
        Thread.currentThread().interrupt();
        try {
            assertThatThrownBy(() -> emulator.execute(
                            List.of(new CompiledMappingTestSuite(binaryProgram, 0, List.of(testCase)))))
                    .isInstanceOf(CpuEmulatorExecutionException.class)
                    .hasCauseInstanceOf(InterruptedException.class);
            assertThat(Thread.currentThread().isInterrupted()).isTrue();
        } finally {
            Thread.interrupted();
        }
    }

    @Test
    @DisplayName("The emulator loads each program and starts after its allocation references")
    void loadsProgramsWithTheirOwnEntryAndExit() {
        // Arrange
        Nand2TetrisCpuEmulator emulator = new Nand2TetrisCpuEmulator();
        RenderedBinaryProgram firstProgram = createRamResetProbe();
        MappingTestCase firstCase = new MappingTestCase("first-program", Map.of(0, 258), Map.of(0, 1));
        List<HackInstruction> secondInstructions = List.of(
                new HackInstruction.Address("7"),
                new HackInstruction.Compute("M", "1", ""),
                new HackInstruction.Address("1"),
                new HackInstruction.Compute("M", "-1", ""),
                new HackInstruction.Address("0"));
        RenderedHackProgram secondHackProgram =
                new HackTextRenderingService().render(secondInstructions, false, CompilationObserver.NONE);
        BinaryCompilerService compiler =
                new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());
        RenderedBinaryProgram secondProgram = ((BinaryCompilationResult.Success)
                        compiler.compile(secondHackProgram, CompilationObserver.NONE))
                .binaryProgram();
        MappingTestCase secondCase = new MappingTestCase("second-program", Map.of(1, 33, 7, 99), Map.of(1, -1, 7, 99));
        List<CompiledMappingTestSuite> suites = List.of(
                new CompiledMappingTestSuite(firstProgram, 0, List.of(firstCase)),
                new CompiledMappingTestSuite(secondProgram, 2, List.of(secondCase)));

        // Act
        List<CpuExecutionResult> executions = emulator.execute(suites);

        // Assert
        assertThat(executions)
                .hasSize(2)
                .allSatisfy(execution ->
                        assertThat(execution.stopReason()).isEqualTo(CpuExecutionResult.StopReason.COMPLETED));
        assertThat(executions).extracting(CpuExecutionResult::programCounter).containsExactly(42, 4);
        assertThat(executions).extracting(CpuExecutionResult::executedCycles).containsExactly(42, 2);
        assertThat(executions.getLast().ramValues()).containsExactlyInAnyOrderEntriesOf(Map.of(1, -1, 7, 99));
    }

    /** Copies prepared RAM, scratch RAM, heap, screen and keyboard cells into RAM[1..7], then overwrites each source. */
    private RenderedBinaryProgram createRamResetProbe() {
        List<Integer> sourceAddresses = List.of(0, 13, 1000, 16383, 16384, 24575, 24576);
        List<HackInstruction> instructions = new ArrayList<>();
        for (int addressIndex = 0; addressIndex < sourceAddresses.size(); addressIndex++) {
            String sourceAddress = sourceAddresses.get(addressIndex).toString();
            instructions.add(new HackInstruction.Address(sourceAddress));
            instructions.add(new HackInstruction.Compute("D", "M", ""));
            instructions.add(new HackInstruction.Address(Integer.toString(addressIndex + 1)));
            instructions.add(new HackInstruction.Compute("M", "D", ""));
            instructions.add(new HackInstruction.Address(sourceAddress));
            instructions.add(new HackInstruction.Compute("M", "1", ""));
        }

        // The CPU stops before this final instruction, after reading and overwriting all seven cells.
        instructions.add(new HackInstruction.Address("0"));
        RenderedHackProgram hackProgram =
                new HackTextRenderingService().render(instructions, false, CompilationObserver.NONE);
        BinaryCompilerService binaryCompilerService =
                new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());
        BinaryCompilationResult.Success compilationResult =
                (BinaryCompilationResult.Success) binaryCompilerService.compile(hackProgram, CompilationObserver.NONE);
        return compilationResult.binaryProgram();
    }
}
