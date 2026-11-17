package dev.yazzin.backend.nand2tetris.infrastructure.emulator;

import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorExecutionException;
import dev.yazzin.backend.nand2tetris.application.exception.CpuEmulatorUnavailableException;
import dev.yazzin.backend.nand2tetris.application.port.CpuEmulator;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.CompiledMappingTestSuite;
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
        // Prepare the worker and its input and result files.
        Path workerJar = copyWorkerJar(executionDirectory);
        Path inputFile = executionDirectory.resolve("input.properties");
        Path resultFile = executionDirectory.resolve("result.properties");
        writeCaseInputs(inputFile, executionDirectory, testSuites);

        // Run the worker and wait for the results.
        Process workerProcess = startWorker(toolsDirectory, workerJar, inputFile, resultFile);
        waitForWorker(workerProcess);

        // Read results in test case order with their requested RAM cells.
        List<MappingTestCase> testCases =
                testSuites.stream().flatMap(suite -> suite.cases().stream()).toList();
        List<CpuExecutionResult> executionResults = readCaseResults(resultFile, testCases);
        return executionResults;
    }

    /** Extracts the separately compiled worker into this request's temporary directory. */
    private Path copyWorkerJar(Path executionDirectory) throws IOException {
        Path workerJar = executionDirectory.resolve("worker.jar");
        try (InputStream workerResource = getClass().getResourceAsStream(WORKER_RESOURCE)) {
            Files.copy(workerResource, workerJar);
        }
        return workerJar;
    }

    /** Starts the worker JVM with the external emulator libraries and the request's input and output files. */
    private Process startWorker(Path toolsDirectory, Path workerJar, Path inputFile, Path resultFile)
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
                inputFile.toString(),
                resultFile.toString());

        // Start the worker in the tools directory without console output.
        Process workerProcess = new ProcessBuilder(workerCommand)
                .directory(toolsDirectory.toFile())
                .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                .redirectError(ProcessBuilder.Redirect.DISCARD)
                .start();
        return workerProcess;
    }

    /** Writes binary files, execution bounds and initial RAM. Expected RAM values stay in the backend. */
    private void writeCaseInputs(Path inputFile, Path executionDirectory, List<CompiledMappingTestSuite> testSuites)
            throws IOException {
        // Set the execution limit shared by all cases.
        Properties workerInputs = new Properties();
        workerInputs.setProperty("cycleLimit", Integer.toString(CYCLE_LIMIT));

        // Cases share their suite's binary file and keep a continuous index across all suites.
        int caseCount = 0;
        for (int suiteIndex = 0; suiteIndex < testSuites.size(); suiteIndex++) {
            CompiledMappingTestSuite testSuite = testSuites.get(suiteIndex);
            Path programFile = writeBinaryProgram(executionDirectory, suiteIndex, testSuite);
            addSuiteCaseInputs(workerInputs, programFile, testSuite, caseCount);
            caseCount += testSuite.cases().size();
        }

        // Store the total case count and worker inputs.
        workerInputs.setProperty("caseCount", Integer.toString(caseCount));
        storeWorkerInputs(inputFile, workerInputs);
    }

    /** Writes one compiled program for all RAM cases belonging to its operand variant. */
    private Path writeBinaryProgram(Path executionDirectory, int suiteIndex, CompiledMappingTestSuite testSuite)
            throws IOException {
        Path programFile = executionDirectory.resolve("program-" + suiteIndex + ".hack");
        Path writtenProgramFile =
                Files.writeString(programFile, testSuite.program().text());
        return writtenProgramFile;
    }

    /** Adds each case's execution bounds and RAM setup under its request-wide index. */
    private void addSuiteCaseInputs(
            Properties workerInputs, Path programFile, CompiledMappingTestSuite testSuite, int firstCaseIndex) {
        // Use the last instruction as the stop address for every case in the suite.
        int stopProgramCounter = testSuite.program().instructions().size() - 1;
        for (int caseIndex = 0; caseIndex < testSuite.cases().size(); caseIndex++) {
            // Give each case a request-wide prefix, for example "case.3.".
            String casePrefix = "case." + (firstCaseIndex + caseIndex) + ".";
            MappingTestCase testCase = testSuite.cases().get(caseIndex);

            // Write the program, execution addresses and RAM inputs for the case.
            workerInputs.setProperty(casePrefix + "program", programFile.toString());
            workerInputs.setProperty(casePrefix + "entryPc", Integer.toString(testSuite.entryProgramCounter()));
            workerInputs.setProperty(casePrefix + "stopPc", Integer.toString(stopProgramCounter));
            addRamInputs(workerInputs, casePrefix, testCase);
        }
    }

    /** Saves the complete request in the properties format read by the worker. */
    private void storeWorkerInputs(Path inputFile, Properties workerInputs) throws IOException {
        try (OutputStream output = Files.newOutputStream(inputFile)) {
            workerInputs.store(output, null);
        }
    }

    /** Adds prepared values and observation addresses for one case without including expectations. */
    private void addRamInputs(Properties workerInputs, String casePrefix, MappingTestCase testCase) {
        // Write the initial value for each RAM address.
        testCase.initialRamValues()
                .forEach((address, value) ->
                        workerInputs.setProperty(casePrefix + "initial." + address, value.toString()));

        // List the addresses to read, for example "0,1,256".
        String addressesToRead = testCase.initialRamValues().keySet().stream()
                .sorted()
                .map(String::valueOf)
                .collect(Collectors.joining(","));
        workerInputs.setProperty(casePrefix + "addresses", addressesToRead);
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

    /** Reads one CPU result per case and rejects incomplete responses. */
    private List<CpuExecutionResult> readCaseResults(Path resultFile, List<MappingTestCase> testCases)
            throws IOException {
        Properties workerResults = loadWorkerResults(resultFile);
        if (Integer.parseInt(workerResults.getProperty("caseCount")) != testCases.size()) {
            throw new IOException("CPU response has the wrong case count");
        }

        List<CpuExecutionResult> executionResults = new ArrayList<>();
        for (int caseIndex = 0; caseIndex < testCases.size(); caseIndex++) {
            String casePrefix = "case." + caseIndex + ".";
            CpuExecutionResult executionResult = readCaseResult(workerResults, casePrefix, testCases.get(caseIndex));
            executionResults.add(executionResult);
        }
        List<CpuExecutionResult> executionResultSnapshot = List.copyOf(executionResults);
        return executionResultSnapshot;
    }

    /** Loads the worker's result properties after checking the response size limit. */
    private Properties loadWorkerResults(Path resultFile) throws IOException {
        if (Files.size(resultFile) > 131072) {
            throw new IOException("CPU response exceeds its size limit");
        }
        Properties workerResults = new Properties();
        try (InputStream input = Files.newInputStream(resultFile)) {
            workerResults.load(input);
        }
        return workerResults;
    }

    /** Reads one case's stopping position and observed RAM cells from the worker response. */
    private CpuExecutionResult readCaseResult(Properties workerResults, String casePrefix, MappingTestCase testCase)
            throws IOException {
        Map<Integer, Integer> ramValues = readRamValues(workerResults, casePrefix, testCase);
        CpuExecutionResult.StopReason stopReason =
                CpuExecutionResult.StopReason.valueOf(workerResults.getProperty(casePrefix + "stopReason"));
        int programCounter = Integer.parseInt(workerResults.getProperty(casePrefix + "pc"));
        int executedCycles = Integer.parseInt(workerResults.getProperty(casePrefix + "cycles"));
        CpuExecutionResult executionResult =
                new CpuExecutionResult(stopReason, programCounter, executedCycles, ramValues);
        return executionResult;
    }

    /** Reads the requested RAM cells as signed 16-bit values. */
    private Map<Integer, Integer> readRamValues(Properties workerResults, String casePrefix, MappingTestCase testCase)
            throws IOException {
        Map<Integer, Integer> ramValues = new LinkedHashMap<>();
        for (int address : testCase.initialRamValues().keySet()) {
            int value = Integer.parseInt(workerResults.getProperty(casePrefix + "ram." + address));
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
