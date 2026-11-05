package dev.yazzin.backend.support.runtime;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("External emulator installation requirements")
class EmulatorToolsTest {
    @TempDir
    Path installationDirectory;

    @ParameterizedTest
    @ValueSource(strings = {"", " "})
    @DisplayName("An empty tools path reports the environment variable needed for emulator tests")
    void reportsUnconfiguredTools(String toolsPath) {
        // Arrange
        boolean requiresVmBuiltIns = false;

        // Act
        Optional<String> unavailableReason = EmulatorTools.unavailableReason(toolsPath, requiresVmBuiltIns);

        // Assert
        assertThat(unavailableReason).contains("NAND2TETRIS_TOOLS is not configured");
    }

    @Test
    @DisplayName("A missing installation reports its absolute directory")
    void reportsMissingDirectory() {
        // Arrange
        Path missingDirectory = installationDirectory.resolve("missing tools");

        // Act
        Optional<String> unavailableReason = EmulatorTools.unavailableReason(missingDirectory.toString(), false);

        // Assert
        assertThat(unavailableReason).contains("tools directory does not exist: " + missingDirectory);
    }

    @Test
    @DisplayName("An incomplete installation names the missing emulator library")
    void reportsMissingLibrary() throws IOException {
        // Arrange
        writeLibraryFiles();
        String missingLibrary = "bin/lib/Simulators.jar";
        Files.delete(installationDirectory.resolve(missingLibrary));

        // Act
        Optional<String> unavailableReason = EmulatorTools.unavailableReason(installationDirectory.toString(), false);

        // Assert
        assertThat(unavailableReason).contains("missing files in " + installationDirectory + ": " + missingLibrary);
    }

    @Test
    @DisplayName("CPU execution needs the emulator libraries without VM built-ins")
    void acceptsCpuLibrariesWithoutVmBuiltIns() throws IOException {
        // Arrange
        writeLibraryFiles();

        // Act
        Optional<String> unavailableReason = EmulatorTools.unavailableReason(installationDirectory.toString(), false);

        // Assert
        assertThat(unavailableReason).isEmpty();
    }

    @Test
    @DisplayName("VM execution reports missing built-in OS classes before launching")
    void reportsMissingVmBuiltIns() throws IOException {
        // Arrange
        writeLibraryFiles();

        // Act
        Optional<String> unavailableReason = EmulatorTools.unavailableReason(installationDirectory.toString(), true);

        // Assert
        assertThat(unavailableReason)
                .hasValueSatisfying(reason -> assertThat(reason)
                        .contains(
                                installationDirectory.toString(),
                                "builtInVMCode/Memory.class",
                                "builtInVMCode/Sys.class"));
    }

    /** Creates installation entries for presence checks without loading emulator bytecode. */
    private void writeLibraryFiles() throws IOException {
        Path libraryDirectory = Files.createDirectories(installationDirectory.resolve("bin/lib"));
        for (String libraryName : List.of("Hack", "HackGUI", "Simulators", "SimulatorsGUI", "Compilers")) {
            Files.createFile(libraryDirectory.resolve(libraryName + ".jar"));
        }
    }
}
