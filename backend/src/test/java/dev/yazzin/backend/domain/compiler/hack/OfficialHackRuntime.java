package dev.yazzin.backend.domain.compiler.hack;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.infrastructure.nand2tetris.Nand2TetrisToolsRuntime;
import java.io.File;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/** Runs production assembly and binary on the bundled CPU emulator. */
final class OfficialHackRuntime {
    /** Reads independent RAM expectations after a bounded number of CPU clock cycles. */
    List<Integer> run(
            Path directory, String assembly, Map<Integer, Integer> initialMemory, List<Integer> addresses, int cycles)
            throws Exception {
        return runProgram(directory, "program.asm", assembly, initialMemory, addresses, cycles);
    }

    /** Loads machine words directly so the emulator cannot repair an incorrect assembler output. */
    List<Integer> runBinary(
            Path directory, String binary, Map<Integer, Integer> initialMemory, List<Integer> addresses, int cycles)
            throws Exception {
        return runProgram(directory, "program.hack", binary, initialMemory, addresses, cycles);
    }

    /** Runs either input format through the same independent CPU and RAM checks. */
    private List<Integer> runProgram(
            Path directory,
            String fileName,
            String code,
            Map<Integer, Integer> initialMemory,
            List<Integer> addresses,
            int cycles)
            throws Exception {
        Path tools = Nand2TetrisToolsRuntime.toolsDirectory();
        Files.createDirectories(directory);
        Files.writeString(directory.resolve(fileName), code);
        StringBuilder script = new StringBuilder("load " + fileName + ",\noutput-file result.out;\n");
        initialMemory.forEach((address, value) -> script.append("set RAM[")
                .append(address)
                .append("] ")
                .append(value)
                .append(",\n"));
        script.append("repeat ").append(cycles).append(" { ticktock; }\n");
        for (int start = 0; start < addresses.size(); start += 16) {
            script.append("output-list ");
            for (int address : addresses.subList(start, Math.min(start + 16, addresses.size()))) {
                script.append("RAM[").append(address).append("]%D1.6.1 ");
            }
            script.append(";\noutput;\n");
        }
        Path scriptPath = directory.resolve("program.tst");
        Files.writeString(scriptPath, script);
        List<Path> entries = new ArrayList<>(List.of(tools.resolve("bin/classes")));
        for (String jar : List.of("Hack", "HackGUI", "Simulators", "SimulatorsGUI", "Compilers")) {
            entries.add(tools.resolve("bin/lib/" + jar + ".jar"));
        }
        String classpath = entries.stream().map(Path::toString).collect(Collectors.joining(File.pathSeparator));
        Path log = directory.resolve("cpu.log");
        Process process = new ProcessBuilder(
                        Path.of(System.getProperty("java.home"), "bin/java").toString(),
                        "-Djava.awt.headless=true",
                        "-cp",
                        classpath,
                        "CPUEmulatorMain",
                        scriptPath.toAbsolutePath().toString())
                .directory(tools.toFile())
                .redirectErrorStream(true)
                .redirectOutput(log.toFile())
                .start();
        boolean finished = process.waitFor(45, TimeUnit.SECONDS);
        if (!finished) process.destroyForcibly();
        String output = Files.readString(log);
        assertThat(finished).as(output).isTrue();
        assertThat(process.exitValue()).as(output).isZero();
        Path result = directory.resolve("result.out");
        assertThat(result).as(output).exists();
        List<String> rows = Files.readAllLines(result).stream()
                .filter(line -> line.startsWith("|"))
                .toList();
        assertThat(rows).as(output).hasSizeGreaterThanOrEqualTo(2);
        return rows.stream()
                .filter(row -> !row.contains("RAM["))
                .flatMap(row -> Arrays.stream(row.split("\\|")))
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .map(Integer::parseInt)
                .toList();
    }
}
