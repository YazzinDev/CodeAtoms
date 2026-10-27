package dev.yazzin.backend.infrastructure.nand2tetris;

import java.io.File;
import java.net.URISyntaxException;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.Path;

/** Locates the bundled headless Nand2Tetris tools without unpacking runtime archives. */
public final class Nand2TetrisToolsRuntime {
    private static final String TOOL_CLASS_RESOURCE = "/nand2tetris-tools/bin/classes/VMEmulatorMain.class";
    private static volatile Path cachedDirectory;

    private Nand2TetrisToolsRuntime() {}

    /** Finds the directly bundled tools or uses an explicitly configured installation. */
    public static Path toolsDirectory() {
        Path configured = configuredDirectory();
        if (configured != null) return requireRuntimeEntries(configured);
        if (cachedDirectory != null) return cachedDirectory;
        synchronized (Nand2TetrisToolsRuntime.class) {
            if (cachedDirectory == null) cachedDirectory = findBundledDirectory();
            return cachedDirectory;
        }
    }

    /** Keeps external installations available for development and deployment overrides. */
    private static Path configuredDirectory() {
        String configured = System.getProperty("nand2tetris.tools", "").strip();
        if (configured.isEmpty())
            configured = System.getenv().getOrDefault("NAND2TETRIS_TOOLS", "").strip();
        if (configured.isEmpty()) return null;
        return Path.of(configured).toAbsolutePath();
    }

    /** Uses the resource folder during development and a sibling folder in staged distributions. */
    private static Path findBundledDirectory() {
        Path resourceDirectory = resourceDirectory();
        if (resourceDirectory != null) return requireRuntimeEntries(resourceDirectory);
        Path distributionDirectory = distributionDirectory();
        if (distributionDirectory != null) return requireRuntimeEntries(distributionDirectory);
        throw new IllegalStateException(
                "Nand2Tetris tools are unavailable. Include the nand2tetris-tools directory beside the "
                        + "backend JAR or set NAND2TETRIS_TOOLS.");
    }

    /** Resolves the ordinary resource tree when the application runs from classes or bootRun. */
    private static Path resourceDirectory() {
        URL classResource = Nand2TetrisToolsRuntime.class.getResource(TOOL_CLASS_RESOURCE);
        if (classResource == null || !classResource.getProtocol().equals("file")) return null;
        try {
            Path classFile = Path.of(classResource.toURI());
            return classFile.getParent().getParent().getParent();
        } catch (URISyntaxException exception) {
            throw new IllegalStateException("Cannot resolve bundled Nand2Tetris tool resources", exception);
        }
    }

    /** Finds the sibling tool directory used by the staged backend distribution. */
    private static Path distributionDirectory() {
        String classpath = System.getProperty("java.class.path", "");
        for (String entry : classpath.split(File.pathSeparator)) {
            Path application = Path.of(entry).toAbsolutePath();
            if (!Files.isRegularFile(application)) continue;
            Path candidate = application.getParent().resolve("nand2tetris-tools");
            if (Files.isDirectory(candidate)) return candidate;
        }
        return null;
    }

    /** Fails before launching an emulator when a configured package is incomplete. */
    private static Path requireRuntimeEntries(Path directory) {
        Path absoluteDirectory = directory.toAbsolutePath().normalize();
        for (String entry : new String[] {
            "bin/classes/VMEmulatorMain.class",
            "bin/classes/CPUEmulatorMain.class",
            "bin/lib/Hack.jar",
            "bin/lib/HackGUI.jar",
            "bin/lib/Simulators.jar",
            "bin/lib/SimulatorsGUI.jar",
            "bin/lib/Compilers.jar"
        }) {
            if (!Files.isRegularFile(absoluteDirectory.resolve(entry)))
                throw new IllegalStateException("Missing Nand2Tetris runtime file: " + entry);
        }
        return absoluteDirectory;
    }
}
