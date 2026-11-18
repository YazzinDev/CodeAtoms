package dev.yazzin.backend.nand2tetris.infrastructure.emulator.worker;

import Hack.CPUEmulator.CPUEmulator;
import Hack.Controller.Command;
import Hack.Controller.CommandException;
import Hack.Controller.ControllerException;
import Hack.Controller.HackController;
import Hack.Controller.ProgramException;
import Hack.Controller.Script;
import Hack.Controller.ScriptException;
import Hack.Controller.VariableException;
import Hack.Utilities.Definitions;
import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;

/** Runs Nand2Tetris scripts with bounded CPU execution and writes results up to the first failed case. */
public final class CpuEmulatorWorker {
    private static final int CYCLE_LIMIT = 10_000;

    private CpuEmulatorWorker() {}

    /** Reuses one emulator for the request and reports the stop reason for each executed case. */
    public static void main(String[] arguments)
            throws IOException, CommandException, ProgramException, VariableException, ScriptException,
                    ControllerException {
        Path executionDirectory = Path.of(arguments[0]);
        CPUEmulator cpu = new CPUEmulator();
        cpu.setAnimationMode(HackController.NO_DISPLAY_CHANGES);
        cpu.setWorkingDir(executionDirectory.toFile());
        String loadedProgram = null;

        // Run scripts in the order written by the backend.
        for (Path testFile : listScripts(executionDirectory)) {
            TestScript testScript = readTestScript(testFile);
            if (!testScript.program().equals(loadedProgram)) {
                cpu.doCommand(new String[] {"load", testScript.program()});
                loadedProgram = testScript.program();
            }
            if (!executeCase(cpu, executionDirectory, testScript)) {
                return;
            }
        }
    }

    /** Uses the numbered filenames to preserve case order without a separate input manifest. */
    private static List<Path> listScripts(Path executionDirectory) throws IOException {
        try (Stream<Path> files = Files.list(executionDirectory)) {
            return files.filter(file -> file.getFileName().toString().endsWith(".tst"))
                    .sorted()
                    .toList();
        }
    }

    /** Reads the script with the installed parser and leaves cycle execution under Java control. */
    private static TestScript readTestScript(Path testFile) throws ScriptException, ControllerException, IOException {
        Script script = new Script(testFile.toString());
        String outputFile = null;
        String compareFile = null;
        List<String[]> simulatorCommands = new ArrayList<>();
        for (int index = 0; index < script.getLength(); index++) {
            Command command = script.getCommandAt(index);
            switch (command.getCode()) {
                case Command.OUTPUT_FILE_COMMAND -> outputFile = (String) command.getArg();
                case Command.COMPARE_TO_COMMAND -> compareFile = (String) command.getArg();
                case Command.SIMULATOR_COMMAND -> simulatorCommands.add((String[]) command.getArg());
                default -> {}
            }
        }
        if (simulatorCommands.isEmpty() || outputFile == null || compareFile == null) {
            throw new IOException("CPU test script is missing a required file");
        }
        // The generated script starts with load. Java runs set commands before entering its own clock loop.
        String program = simulatorCommands.getFirst()[1];
        List<String[]> setupCommands = simulatorCommands.stream()
                .filter(command -> command[0].equals("set"))
                .toList();
        return new TestScript(program, outputFile, compareFile, setupCommands);
    }

    /** Resets the machine, executes the test and records its first comparison failure if present. */
    private static boolean executeCase(CPUEmulator cpu, Path executionDirectory, TestScript script)
            throws IOException, CommandException, ProgramException, VariableException {
        resetMachine(cpu);
        for (String[] setupCommand : script.setupCommands()) {
            cpu.doCommand(setupCommand);
        }

        // The first comparison row contains the exact stopping PC.
        List<String> expectedRows = Files.readAllLines(executionDirectory.resolve(script.compareFile()));
        int entryPc = Integer.parseInt(cpu.getValue("PC"));
        int stopPc = Integer.parseInt(readColumns(expectedRows.get(1)).getFirst());
        ExecutionOutcome outcome = executeUntilExit(cpu, entryPc, stopPc);
        boolean passed = writeOutput(cpu, executionDirectory.resolve(script.outputFile()), expectedRows, outcome);
        System.out.println(outcome.stopReason());
        return passed;
    }

    /** Resets execution and clears RAM while keeping the current program loaded in ROM. */
    private static void resetMachine(CPUEmulator cpu) throws VariableException {
        cpu.restart();

        // restart() leaves ordinary RAM intact. Clear all cells, including screen and keyboard memory.
        for (int address = 0; address < Definitions.RAM_SIZE; address++) {
            cpu.setValue("RAM[" + address + "]", "0");
        }
    }

    /**
     * Runs CPU cycles until the program stops, exhausts its cycle limit or attempts an invalid operation.
     * The instruction at the stop address is not executed.
     */
    private static ExecutionOutcome executeUntilExit(CPUEmulator cpu, int entryPc, int stopPc)
            throws CommandException, VariableException {
        int executedCycles = 0;
        int programCounter = Integer.parseInt(cpu.getValue("PC"));
        while (programCounter >= entryPc && programCounter < stopPc && executedCycles < CYCLE_LIMIT) {
            try {
                cpu.doCommand(new String[] {"ticktock"});
            } catch (ProgramException exception) {
                int failedProgramCounter = Integer.parseInt(cpu.getValue("PC"));
                ExecutionOutcome failedExecution =
                        new ExecutionOutcome(StopReason.PROGRAM_ERROR, failedProgramCounter, executedCycles);
                return failedExecution;
            }
            executedCycles++;
            programCounter = Integer.parseInt(cpu.getValue("PC"));
        }

        // Only the exact stopping address counts as successful completion.
        StopReason stopReason = StopReason.INVALID_PC;
        if (programCounter == stopPc) {
            stopReason = StopReason.COMPLETED;
        } else if (programCounter >= entryPc && programCounter < stopPc && executedCycles == CYCLE_LIMIT) {
            stopReason = StopReason.CYCLE_LIMIT_EXCEEDED;
        }
        ExecutionOutcome executionOutcome = new ExecutionOutcome(stopReason, programCounter, executedCycles);
        return executionOutcome;
    }

    /** Writes the standard output rows through the first mismatch, or just the PC and time on a CPU error. */
    private static boolean writeOutput(
            CPUEmulator cpu, Path outputFile, List<String> expectedRows, ExecutionOutcome outcome)
            throws IOException, VariableException {
        try (BufferedWriter output = Files.newBufferedWriter(outputFile)) {
            writeRow(
                    output,
                    expectedRows.getFirst(),
                    List.of(Integer.toString(outcome.programCounter()), Integer.toString(outcome.executedCycles())));
            if (outcome.stopReason() != StopReason.COMPLETED) {
                return false;
            }

            // Comparison files alternate column headers and expected values.
            for (int row = 2; row < expectedRows.size(); row += 2) {
                if (!compareRamRow(cpu, output, expectedRows.get(row), expectedRows.get(row + 1))) {
                    return false;
                }
            }
            return true;
        }
    }

    /** Reads one group of RAM cells and compares each value constrained by the compare file. */
    private static boolean compareRamRow(CPUEmulator cpu, BufferedWriter output, String header, String expectedRow)
            throws IOException, VariableException {
        List<String> addresses = readColumns(header);
        List<String> expectedValues = readColumns(expectedRow);
        List<String> actualValues = new ArrayList<>();
        boolean passed = true;
        for (int column = 0; column < addresses.size(); column++) {
            String actualValue = cpu.getValue(addresses.get(column));
            String expectedValue = expectedValues.get(column);
            actualValues.add(actualValue);
            passed = passed && (expectedValue.startsWith("*") || expectedValue.equals(actualValue));
        }
        writeRow(output, header, actualValues);
        return passed;
    }

    /** Keeps the output compatible with the test script's fixed-width decimal fields. */
    private static void writeRow(BufferedWriter output, String header, List<String> actualValues) throws IOException {
        output.write(header);
        output.newLine();
        output.write('|');
        for (String value : actualValues) {
            output.write(String.format(Locale.ROOT, " %10s |", value));
        }
        output.newLine();
    }

    /** Reads values or variable names from one row without their alignment spaces. */
    private static List<String> readColumns(String row) {
        return Arrays.stream(row.substring(1, row.length() - 1).split("\\|"))
                .map(String::strip)
                .toList();
    }

    /** Retains the CPU setup and file names parsed from one script. */
    private record TestScript(String program, String outputFile, String compareFile, List<String[]> setupCommands) {}

    /** Keeps the CPU's stopping position and number of completed steps. */
    private record ExecutionOutcome(StopReason stopReason, int programCounter, int executedCycles) {}

    /** Provides the outcome codes reported to the backend alongside the emulator output. */
    private enum StopReason {
        COMPLETED,
        CYCLE_LIMIT_EXCEEDED,
        INVALID_PC,
        PROGRAM_ERROR
    }
}
