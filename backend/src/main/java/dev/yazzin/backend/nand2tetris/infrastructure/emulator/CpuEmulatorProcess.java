package dev.yazzin.backend.nand2tetris.infrastructure.emulator;

import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorExecutionException;
import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorUnavailableException;
import dev.yazzin.backend.nand2tetris.application.port.CpuEmulator;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CompiledMappingTestSuite;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CpuExecutionResult;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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
    private final String toolsPath;

    /** Stores the tools directory path. Its libraries are checked when a validation request runs. */
    public CpuEmulatorProcess(String toolsPath) {
        this.toolsPath = toolsPath;
    }

    /** Runs all cases in one worker process and removes its temporary files when it finishes. */
    @Override
    public List<CpuExecutionResult> execute(List<CompiledMappingTestSuite> testSuites) {
        // Locate the emulator tools and prepare a temporary directory for this run.
        Path toolsDirectory = configuredToolsDirectory();
        Path executionDirectory = null;
        try {
            executionDirectory = Files.createTempDirectory("mapping-cpu-");

            // Run all test cases and collect their CPU results.
            List<CpuExecutionResult> executionResults = executeCases(toolsDirectory, executionDirectory, testSuites);
            return executionResults;
        } catch (InterruptedException exception) {
            // Preserve the interruption so the caller can respond to it.
            Thread.currentThread().interrupt();
            throw new CpuEmulatorExecutionException("CPU validation was interrupted.", exception);
        } catch (IOException | IllegalArgumentException exception) {
            throw new CpuEmulatorExecutionException("CPU validation could not complete.", exception);
        } finally {
            // Remove the temporary files after success or failure.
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

    /** Runs all compiled programs and their cases in one worker and reads its machine-state results. */
    private List<CpuExecutionResult> executeCases(
            Path toolsDirectory, Path executionDirectory, List<CompiledMappingTestSuite> testSuites)
            throws IOException, InterruptedException {
        // Generate the test scripts and comparison files from the compiled cases.
        List<Path> outputFiles = new CpuEmulatorTestFiles().writeTests(executionDirectory, testSuites);
        Path workerJar = copyWorkerJar(executionDirectory);
        Path stopReasons = executionDirectory.resolve("stops.txt");

        // Execute the scripts and read the results reported before the worker stopped.
        Process workerProcess = startWorker(toolsDirectory, workerJar, executionDirectory, stopReasons);
        waitForWorker(workerProcess);
        return readCaseResults(stopReasons, outputFiles);
    }

    /** Extracts the separately compiled worker into this request's temporary directory. */
    private Path copyWorkerJar(Path executionDirectory) throws IOException {
        Path workerJar = executionDirectory.resolve("worker.jar");
        try (InputStream workerResource = getClass().getResourceAsStream(WORKER_RESOURCE)) {
            Files.copy(workerResource, workerJar);
        }
        return workerJar;
    }

    /** Starts the worker with the installed emulator libraries and the generated script directory. */
    private Process startWorker(Path toolsDirectory, Path workerJar, Path executionDirectory, Path stopReasons)
            throws IOException {
        // Collect the emulator libraries for the worker's classpath.
        String libraryClasspath = LIBRARIES.stream()
                .map(library ->
                        toolsDirectory.resolve("bin/lib/" + library + ".jar").toString())
                .collect(Collectors.joining(File.pathSeparator));

        // Build the worker's Java command and file arguments.
        List<String> workerCommand = List.of(
                Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-Djava.awt.headless=true",
                "-Xmx128m",
                "-cp",
                workerJar + File.pathSeparator + libraryClasspath,
                WORKER_CLASS,
                executionDirectory.toString());

        // Capture stop reasons alongside the emulator output files.
        Process workerProcess = new ProcessBuilder(workerCommand)
                .directory(toolsDirectory.toFile())
                .redirectOutput(stopReasons.toFile())
                .redirectError(ProcessBuilder.Redirect.DISCARD)
                .start();
        return workerProcess;
    }

    /** Waits for successful worker exit and terminates the process on timeout or interruption. */
    private void waitForWorker(Process workerProcess) throws IOException, InterruptedException {
        try {
            if (!workerProcess.waitFor(15, TimeUnit.SECONDS)) {
                throw new IOException("CPU worker exceeded its time limit");
            }
            if (workerProcess.exitValue() != 0) {
                throw new IOException("CPU worker failed");
            }
        } finally {
            if (workerProcess.isAlive()) {
                workerProcess.destroyForcibly();
                workerProcess.waitFor(5, TimeUnit.SECONDS);
            }
        }
    }

    /** Pairs each reported stop reason with the corresponding script output. */
    private List<CpuExecutionResult> readCaseResults(Path stopReasons, List<Path> outputFiles) throws IOException {
        List<String> reasons = Files.readAllLines(stopReasons);
        if (reasons.size() > outputFiles.size()) {
            throw new IOException("CPU response contains too many case results");
        }
        List<CpuExecutionResult> executionResults = new ArrayList<>();
        for (int caseIndex = 0; caseIndex < reasons.size(); caseIndex++) {
            CpuExecutionResult executionResult = readCaseResult(outputFiles.get(caseIndex), reasons.get(caseIndex));
            executionResults.add(executionResult);
        }
        return List.copyOf(executionResults);
    }

    /** Reads the CPU position and RAM groups the worker wrote before the first mismatch. */
    private CpuExecutionResult readCaseResult(Path outputFile, String reason) throws IOException {
        List<String> rows = Files.readAllLines(outputFile);
        if (rows.size() < 2 || rows.size() % 2 != 0) {
            throw new IOException("Incomplete CPU output");
        }
        List<String> executionValues = readColumns(rows.get(1));
        int programCounter = Integer.parseInt(executionValues.get(0));
        int executedCycles = Integer.parseInt(executionValues.get(1));
        Map<Integer, Integer> ramValues = new LinkedHashMap<>();
        for (int row = 2; row < rows.size(); row += 2) {
            addRamRow(ramValues, rows.get(row), rows.get(row + 1));
        }
        return new CpuExecutionResult(
                CpuExecutionResult.StopReason.valueOf(reason), programCounter, executedCycles, ramValues);
    }

    /** Matches RAM values to the addresses in the preceding output header. */
    private void addRamRow(Map<Integer, Integer> ramValues, String header, String values) throws IOException {
        List<String> columns = readColumns(header);
        List<String> actualValues = readColumns(values);
        if (columns.size() != actualValues.size()) {
            throw new IOException("CPU output has the wrong number of RAM values");
        }
        for (int column = 0; column < columns.size(); column++) {
            String ramAddress = columns.get(column);
            int address = Integer.parseInt(ramAddress.substring(4, ramAddress.length() - 1));
            int actualValue = Short.parseShort(actualValues.get(column));
            ramValues.put(address, actualValue);
        }
    }

    /** Reads an emulator output row without the fixed-width alignment. */
    private List<String> readColumns(String row) {
        return Arrays.stream(row.substring(1, row.length() - 1).split("\\|"))
                .map(String::strip)
                .toList();
    }

    /** Removes only the files in this execution's freshly created directory. */
    private void removeExecutionFiles(Path executionDirectory) {
        if (executionDirectory == null) {
            return;
        }
        try {
            List<Path> executionFiles = listExecutionFiles(executionDirectory);
            for (Path file : executionFiles) {
                Files.deleteIfExists(file);
            }
            Files.deleteIfExists(executionDirectory);
        } catch (IOException exception) {
            throw new CpuEmulatorExecutionException("Cannot remove CPU validation files.", exception);
        }
    }

    /** Lists request files and closes the directory stream before cleanup deletes them. */
    private List<Path> listExecutionFiles(Path executionDirectory) throws IOException {
        try (Stream<Path> executionFileStream = Files.list(executionDirectory)) {
            List<Path> executionFiles = executionFileStream.toList();
            return executionFiles;
        }
    }
}
