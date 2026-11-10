package dev.yazzin.backend.nand2tetris.domain.service.binary;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.HackProgramTestRunner;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;

@Tag("hack-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Generated binary runs directly on the Nand2Tetris desktop CPU emulator")
class HackBinaryRuntimeTest {
    @TempDir
    Path directory;

    private final HackProgramTestRunner hackProgramTestRunner = new HackProgramTestRunner();
    private final BinaryCompilerService assembler =
            new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());

    @Test
    @DisplayName("Assembled forward jumps and simultaneous A and M writes follow CPU semantics")
    void executesAddressChangesAndJumps() throws Exception {
        // Arrange
        List<HackInstruction> instructions = List.of(
                new HackInstruction.Address("END"),
                new HackInstruction.Compute("", "0", "JMP"),
                new HackInstruction.Address("100"),
                new HackInstruction.Compute("M", "-1", ""),
                new HackInstruction.Label("END"),
                new HackInstruction.Address("123"),
                new HackInstruction.Compute("D", "A", ""),
                new HackInstruction.Address("100"),
                new HackInstruction.Compute("AM", "D", ""),
                new HackInstruction.Compute("M", "1", ""),
                new HackInstruction.Label("HALT"),
                new HackInstruction.Address("HALT"),
                new HackInstruction.Compute("", "0", "JMP"));
        RenderedHackProgram assembly = new RenderedHackProgram(instructions, "", false);

        // Act
        BinaryCompilationResult result = assembler.compile(assembly, CompilationObserver.NONE);
        assertThat(result).isInstanceOf(BinaryCompilationResult.Success.class);
        RenderedBinaryProgram binary = ((BinaryCompilationResult.Success) result).binaryProgram();

        List<Integer> observedRamValues =
                hackProgramTestRunner.runBinary(directory, binary.text(), Map.of(), List.of(100, 123), 100);

        // Assert
        assertThat(observedRamValues).containsExactly(123, 1);
    }
}
