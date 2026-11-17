package dev.yazzin.backend.nand2tetris.infrastructure.emulator;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorUnavailableException;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CompiledMappingTestSuite;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

@DisplayName("CPU worker availability")
class CpuEmulatorProcessTest {
    @TempDir
    Path directory;

    @Test
    @DisplayName("An installation without the official libraries is unavailable")
    void rejectsIncompleteInstallation() {
        // Arrange
        CpuEmulatorProcess cpuEmulatorProcess = new CpuEmulatorProcess(directory.toString());
        RenderedBinaryProgram binaryProgram =
                new RenderedBinaryProgram(List.of(new BinaryInstruction(0)), "0000000000000000", Map.of(), Map.of());
        MappingTestCase testCase = new MappingTestCase("observation", Map.of(0, 258), Map.of(0, 258));

        // Act
        // Assert
        assertThatThrownBy(() -> cpuEmulatorProcess.execute(
                        List.of(new CompiledMappingTestSuite(binaryProgram, 0, List.of(testCase)))))
                .isInstanceOf(CpuEmulatorUnavailableException.class);
    }
}
