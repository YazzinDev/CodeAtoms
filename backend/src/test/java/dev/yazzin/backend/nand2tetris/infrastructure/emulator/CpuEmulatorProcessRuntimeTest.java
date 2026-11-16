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
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackTextRenderingService;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

@Tag("hack-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Packaged CPU worker execution")
class CpuEmulatorProcessRuntimeTest {
    @Test
    @DisplayName("Each case receives fresh RAM and its own initial values on the reused CPU")
    void resetsRamBetweenCases() {
        // Arrange
        CpuEmulatorProcess cpuEmulatorProcess = new CpuEmulatorProcess(System.getenv("NAND2TETRIS_TOOLS"));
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
        List<CpuExecutionResult> executions = cpuEmulatorProcess.execute(binaryProgram, List.of(firstCase, secondCase));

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
    @DisplayName("Interrupted requests stop their worker and preserve the interrupt flag")
    void cancelsWorkerAndPreservesInterrupt() {
        // Arrange
        CpuEmulatorProcess cpuEmulatorProcess = new CpuEmulatorProcess(System.getenv("NAND2TETRIS_TOOLS"));
        RenderedBinaryProgram binaryProgram =
                new RenderedBinaryProgram(List.of(new BinaryInstruction(0)), "0000000000000000");
        MappingTestCase testCase = new MappingTestCase("observation", Map.of(0, 258), Map.of(0, 258));

        // Act
        // Assert
        Thread.currentThread().interrupt();
        try {
            assertThatThrownBy(() -> cpuEmulatorProcess.execute(binaryProgram, List.of(testCase)))
                    .isInstanceOf(CpuEmulatorExecutionException.class)
                    .hasCauseInstanceOf(InterruptedException.class);
            assertThat(Thread.currentThread().isInterrupted()).isTrue();
        } finally {
            Thread.interrupted();
        }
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
