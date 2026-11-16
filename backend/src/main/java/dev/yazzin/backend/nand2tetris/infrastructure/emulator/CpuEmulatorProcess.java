package dev.yazzin.backend.nand2tetris.infrastructure.emulator;

import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorExecutionException;
import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorUnavailableException;
import dev.yazzin.backend.nand2tetris.application.port.CpuEmulator;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Starts a Java worker that runs the official CPU emulator and returns RAM values and execution details. */
public final class CpuEmulatorProcess implements CpuEmulator {
    private static final String WORKER_RESOURCE = "/cpu-emulator/cpu-emulator-worker.jar";
    // The worker is compiled separately and is absent when the backend is built without CPU tools.
    private static final String WORKER_CLASS =
            "dev.yazzin.backend.nand2tetris.infrastructure.emulator.worker.CpuEmulatorWorker";
    private static final List<String> LIBRARIES =
            List.of("Hack", "HackGUI", "Simulators", "SimulatorsGUI", "Compilers");
    private static final int CYCLE_LIMIT = 10000;
    private final String toolsPath;

    /** Stores the tools directory path. Its libraries are checked when a validation request runs. */
    public CpuEmulatorProcess(String toolsPath) {
        this.toolsPath = toolsPath;
    }

    /** Runs all cases in one worker process and removes its temporary files when it finishes. */
    @Override
    public List<CpuExecutionResult> execute(RenderedBinaryProgram program, List<MappingTestCase> testCases) {
        Path toolsDirectory = configuredToolsDirectory();
        Path executionDirectory = null;
        try {
            executionDirectory = Files.createTempDirectory("mapping-cpu-");
            return executeCases(toolsDirectory, executionDirectory, program, testCases);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new CpuEmulatorExecutionException("CPU validation was interrupted.", exception);
        } catch (IOException | IllegalArgumentException exception) {
            throw new CpuEmulatorExecutionException("CPU validation could not complete.", exception);
        } finally {
            removeExecutionFiles(executionDirectory);
        }
    }

    /** Returns the tools directory or reports missing libraries or a missing worker JAR. */
    private Path configuredToolsDirectory() {
        if (toolsPath == null || toolsPath.isBlank()) {
            throw new CpuEmulatorUnavailableException("CPU validation requires NAND2TETRIS_TOOLS.");
        }
        Path toolsDirectory = Path.of(toolsPath).toAbsolutePath();
        boolean librariesExist = LIBRARIES.stream()
                .allMatch(library -> Files.isRegularFile(toolsDirectory.resolve("bin/lib/" + library + ".jar")));
        if (!librariesExist || getClass().getResource(WORKER_RESOURCE) == null) {
            throw new CpuEmulatorUnavailableException("The CPU tools or packaged validation worker are unavailable.");
        }
        return toolsDirectory;
    }

    /** Runs the binary and all cases in one worker and reads its machine-state results. */
    private List<CpuExecutionResult> executeCases(
            Path toolsDirectory,
            Path executionDirectory,
            RenderedBinaryProgram program,
            List<MappingTestCase> testCases)
            throws IOException, InterruptedException {
        Path workerJar = executionDirectory.resolve("worker.jar");
        try (InputStream workerResource = getClass().getResourceAsStream(WORKER_RESOURCE)) {
            Files.copy(workerResource, workerJar);
        }
        Path programFile = Files.writeString(executionDirectory.resolve("program.hack"), program.text());
        Path inputFile = executionDirectory.resolve("input.properties");
        Path resultFile = executionDirectory.resolve("result.properties");
        writeCaseInputs(inputFile, programFile, program.instructions().size() - 1, testCases);

        String libraryClasspath = LIBRARIES.stream()
                .map(library ->
                        toolsDirectory.resolve("bin/lib/" + library + ".jar").toString())
                .collect(Collectors.joining(File.pathSeparator));
        List<String> command = List.of(
                Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-Djava.awt.headless=true",
                "-Xmx128m",
                "-cp",
                workerJar + File.pathSeparator + libraryClasspath,
                WORKER_CLASS,
                inputFile.toString(),
                resultFile.toString());
        Process process = new ProcessBuilder(command)
                .directory(toolsDirectory.toFile())
                .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                .redirectError(ProcessBuilder.Redirect.DISCARD)
                .start();
        waitForWorker(process);
        return readCaseResults(resultFile, testCases);
    }

    /**
     * Writes the program path, execution limits, initial RAM and addresses to read for the worker.
     * Expected RAM values stay in the backend for the comparison.
     */
    private void writeCaseInputs(
            Path inputFile, Path programFile, int stopProgramCounter, List<MappingTestCase> testCases)
            throws IOException {
        Properties inputs = new Properties();
        inputs.setProperty("program", programFile.toString());
        inputs.setProperty("stopPc", Integer.toString(stopProgramCounter));
        inputs.setProperty("cycleLimit", Integer.toString(CYCLE_LIMIT));
        inputs.setProperty("caseCount", Integer.toString(testCases.size()));
        for (int caseIndex = 0; caseIndex < testCases.size(); caseIndex++) {
            MappingTestCase testCase = testCases.get(caseIndex);
            String prefix = "case." + caseIndex + ".";
            testCase.initialRamValues()
                    .forEach((address, value) -> inputs.setProperty(prefix + "initial." + address, value.toString()));
            String addresses = testCase.initialRamValues().keySet().stream()
                    .sorted()
                    .map(String::valueOf)
                    .collect(Collectors.joining(","));
            inputs.setProperty(prefix + "addresses", addresses);
        }
        try (OutputStream output = Files.newOutputStream(inputFile)) {
            inputs.store(output, null);
        }
    }

    /** Waits for successful worker exit and terminates the process on timeout or interruption. */
    private void waitForWorker(Process process) throws IOException, InterruptedException {
        try {
            if (!process.waitFor(15, TimeUnit.SECONDS)) {
                throw new IOException("CPU worker exceeded its time limit");
            }
            if (process.exitValue() != 0) {
                throw new IOException("CPU worker failed");
            }
        } finally {
            if (process.isAlive()) {
                process.destroyForcibly();
                process.waitFor(5, TimeUnit.SECONDS);
            }
        }
    }

    /** Reads one CPU result per case and rejects incomplete responses. */
    private List<CpuExecutionResult> readCaseResults(Path resultFile, List<MappingTestCase> testCases)
            throws IOException {
        if (Files.size(resultFile) > 131072) {
            throw new IOException("CPU response exceeds its size limit");
        }
        Properties results = new Properties();
        try (InputStream input = Files.newInputStream(resultFile)) {
            results.load(input);
        }
        if (Integer.parseInt(results.getProperty("caseCount")) != testCases.size()) {
            throw new IOException("CPU response has the wrong case count");
        }

        List<CpuExecutionResult> executions = new ArrayList<>();
        for (int caseIndex = 0; caseIndex < testCases.size(); caseIndex++) {
            String prefix = "case." + caseIndex + ".";
            Map<Integer, Integer> ramValues = readRamValues(results, prefix, testCases.get(caseIndex));
            CpuExecutionResult.StopReason stopReason =
                    CpuExecutionResult.StopReason.valueOf(results.getProperty(prefix + "stopReason"));
            int programCounter = Integer.parseInt(results.getProperty(prefix + "pc"));
            int executedCycles = Integer.parseInt(results.getProperty(prefix + "cycles"));
            executions.add(new CpuExecutionResult(stopReason, programCounter, executedCycles, ramValues));
        }
        return List.copyOf(executions);
    }

    /** Reads the requested RAM cells as signed 16-bit values. */
    private Map<Integer, Integer> readRamValues(Properties results, String prefix, MappingTestCase testCase)
            throws IOException {
        Map<Integer, Integer> ramValues = new LinkedHashMap<>();
        for (int address : testCase.initialRamValues().keySet()) {
            int value = Integer.parseInt(results.getProperty(prefix + "ram." + address));
            if (value < Short.MIN_VALUE || value > Short.MAX_VALUE) {
                throw new IOException("CPU response contains an invalid machine word");
            }
            ramValues.put(address, value);
        }
        return ramValues;
    }

    /** Removes only the files in this execution's freshly created directory. */
    private void removeExecutionFiles(Path executionDirectory) {
        if (executionDirectory == null) {
            return;
        }
        try {
            List<Path> executionFiles;
            try (Stream<Path> files = Files.list(executionDirectory)) {
                executionFiles = files.toList();
            }
            for (Path file : executionFiles) {
                Files.deleteIfExists(file);
            }
            Files.deleteIfExists(executionDirectory);
        } catch (IOException exception) {
            throw new CpuEmulatorExecutionException("Cannot remove CPU validation files.", exception);
        }
    }
}
