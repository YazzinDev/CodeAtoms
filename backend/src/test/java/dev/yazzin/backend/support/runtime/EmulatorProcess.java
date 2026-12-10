package dev.yazzin.backend.support.runtime;

import static dev.yazzin.backend.support.runtime.EmulatorProcessProtocol.MAIN_CLASS_NAME;
import static dev.yazzin.backend.support.runtime.EmulatorProcessProtocol.OBSERVED_RAM_VALUES_PREFIX;
import static org.assertj.core.api.Assertions.assertThat;

import Hack.CPUEmulator.CPUEmulator;
import java.io.File;
import java.io.IOException;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/** Runs the official VM or CPU in an isolated process and returns its observed RAM values. */
public final class EmulatorProcess {
    private static final int EXECUTION_TIMEOUT_SECONDS = 45;
    private static final int TERMINATION_TIMEOUT_SECONDS = 5;

    private EmulatorProcess() {}

    /** Loads all VM modules in the given directory and returns RAM values after the instruction budget. */
    public static List<Integer> runVmProgram(
            Path programDirectory,
            Map<Integer, Integer> initialRamValues,
            List<Integer> observedRamAddresses,
            int instructionCount)
            throws IOException, InterruptedException {
        return runProgram(
                "vm",
                programDirectory,
                initialRamValues,
                observedRamAddresses,
                instructionCount,
                programDirectory.resolve("emulator.log"));
    }

    /** Loads an assembly or binary file and returns RAM values after the requested CPU cycles. */
    public static List<Integer> runCpuProgram(
            Path programFile, Map<Integer, Integer> initialRamValues, List<Integer> observedRamAddresses, int cycles)
            throws IOException, InterruptedException {
        return runProgram(
                "cpu",
                programFile,
                initialRamValues,
                observedRamAddresses,
                cycles,
                programFile.getParent().resolve("cpu.log"));
    }

    /** Collects RAM values from the child process and keeps emulator diagnostics in the test log. */
    private static List<Integer> runProgram(
            String emulatorKind,
            Path programPath,
            Map<Integer, Integer> initialRamValues,
            List<Integer> observedRamAddresses,
            int instructionCount,
            Path processLogFile)
            throws IOException, InterruptedException {
        // Pass the addresses in a file so the full screen fits on Windows.
        Path addressFile = processLogFile.resolveSibling("observed-ram-addresses.txt");
        Files.write(
                addressFile, observedRamAddresses.stream().map(String::valueOf).toList());
        List<String> command =
                createCommand(emulatorKind, programPath, initialRamValues, addressFile, instructionCount);
        Process process = new ProcessBuilder(command)
                .redirectError(processLogFile.toFile())
                .start();
        String ramValueResponse = readCompletedProcessOutput(process, processLogFile);
        return parseObservedRamValues(ramValueResponse, observedRamAddresses.size());
    }

    /** Passes program inputs as separate arguments without a shell or emulator test script. */
    private static List<String> createCommand(
            String emulatorKind,
            Path programPath,
            Map<Integer, Integer> initialRamValues,
            Path addressFile,
            int instructionCount)
            throws IOException {
        String initialRamEntries = initialRamValues.entrySet().stream()
                .map(entry -> entry.getKey() + "=" + entry.getValue())
                .collect(Collectors.joining(","));
        return List.of(
                Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-Djava.awt.headless=true",
                "-cp",
                emulatorClasspath(),
                MAIN_CLASS_NAME,
                emulatorKind,
                programPath.toAbsolutePath().toString(),
                String.valueOf(instructionCount),
                initialRamEntries,
                addressFile.toAbsolutePath().toString());
    }

    /** Supplies the test entry point and the bundled simulator to the isolated JVM. */
    private static String emulatorClasspath() throws IOException {
        try {
            Path testClasses = Path.of(EmulatorProcess.class
                    .getProtectionDomain()
                    .getCodeSource()
                    .getLocation()
                    .toURI());
            Path emulatorClasses = Path.of(CPUEmulator.class
                    .getProtectionDomain()
                    .getCodeSource()
                    .getLocation()
                    .toURI());
            return testClasses + File.pathSeparator + emulatorClasses;
        } catch (URISyntaxException exception) {
            throw new IOException("Cannot locate the emulator test classpath", exception);
        }
    }

    /** Drains stdout while waiting, checks process success and stops the emulator on timeout or interruption. */
    private static String readCompletedProcessOutput(Process process, Path processLogFile)
            throws IOException, InterruptedException {
        try (ExecutorService outputReader = Executors.newVirtualThreadPerTaskExecutor()) {
            Future<String> ramValueResponse = outputReader.submit(
                    () -> new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8));
            try {
                boolean finished = process.waitFor(EXECUTION_TIMEOUT_SECONDS, TimeUnit.SECONDS);
                if (!finished) {
                    terminate(process);
                }
                String emulatorLogText = Files.readString(processLogFile);
                assertThat(finished)
                        .as("Emulator timed out: %s", emulatorLogText)
                        .isTrue();
                assertThat(process.exitValue())
                        .as("Emulator process exit code. Output: %s", emulatorLogText)
                        .isZero();
                return ramValueResponse.get();
            } catch (ExecutionException exception) {
                throw new IOException("Cannot read the emulator RAM response", exception.getCause());
            } finally {
                if (process.isAlive()) {
                    terminate(process);
                }
            }
        }
    }

    /** Requires a complete response with one signed value for each requested address. */
    private static List<Integer> parseObservedRamValues(String ramValueResponse, int observedRamValueCount) {
        // Response contract: EmulatorTestProcessMain.main() writes this line to stdout after execution and RAM reads.
        // Remove surrounding whitespace, including the line ending added by println, before checking the prefix.
        String responseLine = ramValueResponse.strip();
        assertThat(responseLine).as("Completed emulator RAM response").startsWith(OBSERVED_RAM_VALUES_PREFIX);

        // RAM values: An empty payload is valid when no RAM addresses were requested.
        String ramValueList = responseLine.substring(OBSERVED_RAM_VALUES_PREFIX.length());
        List<Integer> observedRamValues = ramValueList.isEmpty()
                ? List.of()
                : Arrays.stream(ramValueList.split(",")).map(Integer::parseInt).toList();

        // Response completeness: Each requested address must have one value, including repeated addresses.
        assertThat(observedRamValues).as("Requested RAM value count").hasSize(observedRamValueCount);
        return observedRamValues;
    }

    /** Waits for forced termination so Windows can release temporary emulator files. */
    private static void terminate(Process process) throws InterruptedException {
        process.destroyForcibly();
        assertThat(process.waitFor(TERMINATION_TIMEOUT_SECONDS, TimeUnit.SECONDS))
                .as("Emulator process %s terminates after cancellation", process.pid())
                .isTrue();
    }
}
