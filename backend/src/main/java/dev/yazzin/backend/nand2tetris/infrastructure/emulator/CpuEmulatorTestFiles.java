package dev.yazzin.backend.nand2tetris.infrastructure.emulator;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.CompiledMappingTestSuite;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Writes the Hack programs and Nand2Tetris test files used by the CPU worker. */
final class CpuEmulatorTestFiles {
    private static final int MAX_OUTPUT_COLUMNS = 20;
    private static final String UNCHECKED_VALUE = "************";

    /** Shares one binary per program and returns output paths in test case order. */
    List<Path> writeTests(Path executionDirectory, List<CompiledMappingTestSuite> testSuites) throws IOException {
        List<Path> outputFiles = new ArrayList<>();
        for (int suiteIndex = 0; suiteIndex < testSuites.size(); suiteIndex++) {
            CompiledMappingTestSuite suite = testSuites.get(suiteIndex);
            String programFile = "program-" + suiteIndex + ".hack";
            Files.writeString(
                    executionDirectory.resolve(programFile), suite.program().text());
            int stopProgramCounter = suite.program().instructions().size() - 1;
            for (MappingTestCase testCase : suite.cases()) {
                Path outputFile = writeTest(
                        executionDirectory,
                        programFile,
                        suite.entryProgramCounter(),
                        stopProgramCounter,
                        testCase,
                        outputFiles.size());
                outputFiles.add(outputFile);
            }
        }
        return List.copyOf(outputFiles);
    }

    /** Writes the machine setup, stop address and expected RAM for one case. */
    private Path writeTest(
            Path executionDirectory,
            String programFile,
            int entryProgramCounter,
            int stopProgramCounter,
            MappingTestCase testCase,
            int caseIndex)
            throws IOException {
        String caseFile = String.format(Locale.ROOT, "case-%06d", caseIndex);
        StringBuilder script = new StringBuilder()
                .append("load ")
                .append(programFile)
                .append(",\n")
                .append("output-file ")
                .append(caseFile)
                .append(".out,\n")
                .append("compare-to ")
                .append(caseFile)
                .append(".cmp;\n");

        // Keep the RAM order stable so the same change is reported first on every run.
        List<Integer> addresses =
                testCase.initialRamValues().keySet().stream().sorted().toList();
        for (int address : addresses) {
            script.append("set RAM[")
                    .append(address)
                    .append("] ")
                    .append(testCase.initialRamValues().get(address))
                    .append(",\n");
        }
        script.append("set A ")
                .append(17 + caseIndex)
                .append(",\n")
                .append("set D ")
                .append(-23 - caseIndex)
                .append(",\n")
                .append("set PC ")
                .append(entryProgramCounter)
                .append(";\n")
                .append("while PC < ")
                .append(stopProgramCounter)
                .append(" {\n    ticktock;\n}\n");

        // Report PC and time before RAM so both are available when execution fails.
        StringBuilder comparison = new StringBuilder();
        appendOutput(
                script, comparison, List.of("PC", "time"), List.of(formatValue(stopProgramCounter), UNCHECKED_VALUE));
        for (int firstAddress = 0; firstAddress < addresses.size(); firstAddress += MAX_OUTPUT_COLUMNS) {
            int endAddress = Math.min(firstAddress + MAX_OUTPUT_COLUMNS, addresses.size());
            List<Integer> group = addresses.subList(firstAddress, endAddress);
            List<String> columns =
                    group.stream().map(address -> "RAM[" + address + "]").toList();
            List<String> expectedValues = group.stream()
                    .map(address -> formatValue(testCase.expectedRamValues().get(address)))
                    .toList();
            appendOutput(script, comparison, columns, expectedValues);
        }
        Files.writeString(executionDirectory.resolve(caseFile + ".tst"), script);
        Files.writeString(executionDirectory.resolve(caseFile + ".cmp"), comparison);
        return executionDirectory.resolve(caseFile + ".out");
    }

    /** Writes matching script columns and comparison rows in the official fixed-width format. */
    private void appendOutput(
            StringBuilder script, StringBuilder comparison, List<String> columns, List<String> expectedValues) {
        script.append("output-list");
        comparison.append('|');
        for (String column : columns) {
            script.append(' ').append(column).append("%D1.10.1");
            int padding = UNCHECKED_VALUE.length() - column.length();
            comparison
                    .append(" ".repeat(padding / 2))
                    .append(column)
                    .append(" ".repeat(padding - padding / 2))
                    .append('|');
        }
        script.append(";\noutput;\n");
        comparison.append("\n|").append(String.join("|", expectedValues)).append("|\n");
    }

    /** Leaves unchecked cells printable in the emulator output and unrestricted in the comparison. */
    private String formatValue(Integer value) {
        return value == null ? UNCHECKED_VALUE : String.format(Locale.ROOT, " %10d ", value);
    }
}
