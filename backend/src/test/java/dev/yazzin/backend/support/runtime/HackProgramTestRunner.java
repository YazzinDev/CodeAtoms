package dev.yazzin.backend.support.runtime;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Runs Hack assembly or binary in the official CPU emulator and returns the requested RAM values. */
public final class HackProgramTestRunner {
    /** Reads independent RAM expectations after a bounded number of CPU clock cycles. */
    public List<Integer> runAssembly(
            Path directory,
            String assembly,
            Map<Integer, Integer> initialRamValues,
            List<Integer> observedRamAddresses,
            int cycles)
            throws IOException, InterruptedException {
        return runProgram(directory, "program.asm", assembly, initialRamValues, observedRamAddresses, cycles);
    }

    /** Loads machine words directly so the emulator cannot repair an incorrect assembler output. */
    public List<Integer> runBinary(
            Path directory,
            String binary,
            Map<Integer, Integer> initialRamValues,
            List<Integer> observedRamAddresses,
            int cycles)
            throws IOException, InterruptedException {
        return runProgram(directory, "program.hack", binary, initialRamValues, observedRamAddresses, cycles);
    }

    /** Runs either input format through the same independent CPU and RAM checks. */
    private List<Integer> runProgram(
            Path directory,
            String fileName,
            String code,
            Map<Integer, Integer> initialRamValues,
            List<Integer> observedRamAddresses,
            int cycles)
            throws IOException, InterruptedException {
        Path programFile = writeProgramFile(directory, fileName, code);
        return EmulatorProcess.runCpuProgram(programFile, initialRamValues, observedRamAddresses, cycles);
    }

    /** Writes the program in the test's temporary directory and returns the file consumed by the emulator. */
    private Path writeProgramFile(Path directory, String fileName, String code) throws IOException {
        Files.createDirectories(directory);
        return Files.writeString(directory.resolve(fileName), code);
    }
}
