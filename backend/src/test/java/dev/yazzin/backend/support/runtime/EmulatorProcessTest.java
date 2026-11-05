package dev.yazzin.backend.support.runtime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.support.source.CompilerTextFixtures;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@ExtendWith(EmulatorAvailability.class)
@DisplayName("Official emulator processes return observed RAM values")
class EmulatorProcessTest {
    private static final int PROGRAM_WRITE_ADDRESS = 8000;
    private static final int NEGATIVE_VALUE_ADDRESS = 8001;
    private static final int POSITIVE_VALUE_ADDRESS = 8002;
    private static final int EXECUTION_STEPS = 100;

    @TempDir
    Path directory;

    @Test
    @Tag("vm-runtime")
    @DisplayName("VM RAM reads preserve signed values, requested order and repeated addresses")
    void returnsVmRamValuesInRequestedOrder() throws Exception {
        // Arrange
        Path vmModuleFile = writeProgramFixture("Sys.vm");
        Map<Integer, Integer> initialRamValues =
                Map.of(PROGRAM_WRITE_ADDRESS, 9, NEGATIVE_VALUE_ADDRESS, -32768, POSITIVE_VALUE_ADDRESS, 32767);
        List<Integer> observedRamAddresses =
                List.of(POSITIVE_VALUE_ADDRESS, PROGRAM_WRITE_ADDRESS, NEGATIVE_VALUE_ADDRESS, PROGRAM_WRITE_ADDRESS);

        // Act
        List<Integer> observedRamValues = EmulatorProcess.runVmProgram(
                vmModuleFile.getParent(), initialRamValues, observedRamAddresses, EXECUTION_STEPS);

        // Assert
        assertThat(observedRamValues).containsExactly(32767, -17, -32768, -17);
    }

    @ParameterizedTest
    @ValueSource(strings = {"program.asm", "program.hack"})
    @Tag("hack-runtime")
    @DisplayName("Assembly and binary RAM reads preserve signed values, requested order and repeated addresses")
    void returnsCpuRamValuesInRequestedOrder(String programFileName) throws Exception {
        // Arrange
        Path programFile = writeProgramFixture(programFileName);
        Map<Integer, Integer> initialRamValues =
                Map.of(PROGRAM_WRITE_ADDRESS, 9, NEGATIVE_VALUE_ADDRESS, -32768, POSITIVE_VALUE_ADDRESS, 32767);
        List<Integer> observedRamAddresses =
                List.of(POSITIVE_VALUE_ADDRESS, PROGRAM_WRITE_ADDRESS, NEGATIVE_VALUE_ADDRESS, PROGRAM_WRITE_ADDRESS);

        // Act
        List<Integer> observedRamValues =
                EmulatorProcess.runCpuProgram(programFile, initialRamValues, observedRamAddresses, EXECUTION_STEPS);

        // Assert
        assertThat(observedRamValues).containsExactly(32767, -1, -32768, -1);
    }

    @Test
    @Tag("hack-runtime")
    @DisplayName("A completed CPU run returns an empty RAM list when no addresses are requested")
    void returnsEmptyRamValuesWhenNoAddressesAreRequested() throws Exception {
        // Arrange
        Path programFile = writeProgramFixture("program.asm");

        // Act
        List<Integer> observedRamValues =
                EmulatorProcess.runCpuProgram(programFile, Map.of(), List.of(), EXECUTION_STEPS);

        // Assert
        assertThat(observedRamValues).isEmpty();
    }

    @Test
    @Tag("hack-runtime")
    @DisplayName("A missing CPU program fails with emulator diagnostics even when no RAM addresses are requested")
    void reportsProgramLoadingFailure() {
        // Arrange
        Path missingProgramFile = directory.resolve("missing-program.asm");

        // Act
        Throwable executionFailure = catchThrowable(
                () -> EmulatorProcess.runCpuProgram(missingProgramFile, Map.of(), List.of(), EXECUTION_STEPS));

        // Assert
        assertThat(executionFailure).isInstanceOf(AssertionError.class).hasMessageContaining("missing-program.asm");
    }

    /** Loads independent VM, assembly and binary fixtures into a program directory containing spaces. */
    private Path writeProgramFixture(String fileName) throws IOException {
        Path programDirectory = Files.createDirectories(directory.resolve("RAM observation"));
        String programText = CompilerTextFixtures.readLfText("/runtime/ram-observation/" + fileName);
        return Files.writeString(programDirectory.resolve(fileName), programText);
    }
}
