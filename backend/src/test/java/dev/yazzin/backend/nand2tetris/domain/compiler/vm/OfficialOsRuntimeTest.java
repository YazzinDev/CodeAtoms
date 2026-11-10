package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.EmulatorProcess;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("vm-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("Official Project 12 programs with the bundled OS")
class OfficialOsRuntimeTest {
    @TempDir
    Path directory;

    @ParameterizedTest
    @ValueSource(strings = {"ArrayTest", "MathTest", "MemoryTest"})
    @DisplayName("The official VM emulator produces the published RAM comparison values")
    void matchesOfficialComparison(String programName) throws Exception {
        // Arrange
        String fixtureDirectory = "/nand2tetris-project12/" + programName + "/";
        Files.writeString(directory.resolve("Main.vm"), readLfText(fixtureDirectory + "Main.vm"));
        for (RenderedVmModule osModule : new OsVmModuleLoader().loadModules()) {
            Files.writeString(directory.resolve(osModule.module().moduleName() + ".vm"), osModule.text());
        }
        List<Integer> expectedRamValues = Arrays.stream(readLfText(fixtureDirectory + programName + ".cmp")
                        .lines()
                        .toList()
                        .get(1)
                        .split("\\|"))
                .map(String::strip)
                .filter(value -> !value.isEmpty())
                .map(Integer::parseInt)
                .toList();
        List<Integer> observedRamAddresses =
                IntStream.range(8000, 8000 + expectedRamValues.size()).boxed().toList();

        // Act
        List<Integer> actualRamValues =
                EmulatorProcess.runVmProgram(directory, Map.of(), observedRamAddresses, 1_000_000);

        // Assert
        assertThat(actualRamValues).containsExactlyElementsOf(expectedRamValues);
    }
}
