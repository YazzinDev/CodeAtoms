package dev.yazzin.backend.support.runtime;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/** Locates external emulator libraries and VM built-ins needed by the runtime tests. */
final class EmulatorTools {
    static final List<String> LIBRARY_FILES = List.of(
            "bin/lib/Hack.jar",
            "bin/lib/HackGUI.jar",
            "bin/lib/Simulators.jar",
            "bin/lib/SimulatorsGUI.jar",
            "bin/lib/Compilers.jar");
    private static final List<String> VM_BUILT_IN_FILES =
            List.of("Array", "JackOSClass", "Keyboard", "Math", "Memory", "Output", "Screen", "String", "Sys");

    private EmulatorTools() {}

    /** Reads the shared tools directory from the environment used for emulator test execution. */
    static String configuredToolsPath() {
        return System.getenv().getOrDefault("NAND2TETRIS_TOOLS", "").strip();
    }

    /** Reports missing installation files before tests attempt to launch the official tools. */
    static Optional<String> unavailableReason(String configuredToolsPath, boolean requiresVmBuiltIns) {
        if (configuredToolsPath.isBlank()) {
            return Optional.of("NAND2TETRIS_TOOLS is not configured");
        }
        Path toolsDirectory = Path.of(configuredToolsPath).toAbsolutePath().normalize();
        if (!Files.isDirectory(toolsDirectory)) {
            return Optional.of("tools directory does not exist: " + toolsDirectory);
        }
        Stream<String> requiredFiles = LIBRARY_FILES.stream();
        if (requiresVmBuiltIns) {
            requiredFiles = Stream.concat(
                    requiredFiles, VM_BUILT_IN_FILES.stream().map(name -> "builtInVMCode/" + name + ".class"));
        }
        List<String> missingFiles = requiredFiles
                .filter(fileName -> !Files.isRegularFile(toolsDirectory.resolve(fileName)))
                .toList();
        if (!missingFiles.isEmpty()) {
            return Optional.of("missing files in " + toolsDirectory + ": " + String.join(", ", missingFiles));
        }
        return Optional.empty();
    }
}
