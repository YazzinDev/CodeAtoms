package dev.yazzin.backend.nand2tetris.infrastructure.emulator.worker;

import Hack.CPUEmulator.CPUEmulator;
import Hack.Controller.CommandException;
import Hack.Controller.HackController;
import Hack.Controller.ProgramException;
import Hack.Controller.VariableException;
import Hack.Utilities.Definitions;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

/** Runs compiled mapping programs with each case's initial RAM and writes the actual RAM values for backend comparison. */
public final class CpuEmulatorWorker {
    private CpuEmulatorWorker() {}

    /** Reads the case input file, runs each case and writes its observed values to the result file. */
    public static void main(String[] arguments)
            throws IOException, CommandException, ProgramException, VariableException {
        Properties caseInputs = readCaseInputs(Path.of(arguments[0]));
        Properties caseResults = executeCases(caseInputs);
        writeCaseResults(Path.of(arguments[1]), caseResults);
    }

    /** Reads the programs, execution bounds and RAM setups supplied by the backend. */
    private static Properties readCaseInputs(Path inputFile) throws IOException {
        Properties caseInputs = new Properties();
        try (InputStream input = Files.newInputStream(inputFile)) {
            caseInputs.load(input);
        }
        return caseInputs;
    }

    /** Executes all cases on one CPU, loading a new program only when the operand variant changes. */
    private static Properties executeCases(Properties caseInputs)
            throws CommandException, ProgramException, VariableException {
        CPUEmulator cpu = createCpu();
        Path loadedProgramFile = null;
        Properties caseResults = new Properties();
        int caseCount = Integer.parseInt(caseInputs.getProperty("caseCount"));
        for (int caseIndex = 0; caseIndex < caseCount; caseIndex++) {
            Path programFile = Path.of(caseInputs.getProperty("case." + caseIndex + ".program"));
            loadedProgramFile = loadCaseProgram(cpu, programFile, loadedProgramFile);
            executeCase(cpu, caseInputs, caseResults, caseIndex);
        }
        caseResults.setProperty("caseCount", Integer.toString(caseCount));
        return caseResults;
    }

    /** Keeps the current ROM for cases sharing a program and otherwise loads the requested binary file. */
    private static Path loadCaseProgram(CPUEmulator cpu, Path programFile, Path loadedProgramFile)
            throws CommandException, ProgramException, VariableException {
        if (programFile.equals(loadedProgramFile)) {
            return loadedProgramFile;
        }
        cpu.setWorkingDir(programFile.getParent().toFile());
        cpu.doCommand(new String[] {"load", programFile.getFileName().toString()});
        return programFile;
    }

    /** Saves observed RAM and execution details for the backend comparison. */
    private static void writeCaseResults(Path resultFile, Properties caseResults) throws IOException {
        try (OutputStream output = Files.newOutputStream(resultFile)) {
            caseResults.store(output, null);
        }
    }

    /** Creates the CPU shared by every program and RAM case in one request. */
    private static CPUEmulator createCpu() {
        CPUEmulator cpu = new CPUEmulator();
        cpu.setAnimationMode(HackController.NO_DISPLAY_CHANGES);
        return cpu;
    }

    /** Runs one case with fresh RAM and registers, then records RAM values and the reason execution stopped. */
    private static void executeCase(CPUEmulator cpu, Properties caseInputs, Properties caseResults, int caseIndex)
            throws CommandException, ProgramException, VariableException {
        resetMachine(cpu);
        String casePrefix = "case." + caseIndex + ".";
        initializeMachine(cpu, caseInputs, casePrefix, caseIndex);
        int entryPc = Integer.parseInt(caseInputs.getProperty(casePrefix + "entryPc"));
        int stopPc = Integer.parseInt(caseInputs.getProperty(casePrefix + "stopPc"));
        int cycleLimit = Integer.parseInt(caseInputs.getProperty("cycleLimit"));
        ExecutionOutcome executionOutcome = executeUntilExit(cpu, entryPc, stopPc, cycleLimit);

        // Program errors belong to this case. The next case receives a freshly reset machine.
        caseResults.setProperty(casePrefix + "stopReason", executionOutcome.stopReason());
        caseResults.setProperty(casePrefix + "pc", Integer.toString(executionOutcome.programCounter()));
        caseResults.setProperty(casePrefix + "cycles", Integer.toString(executionOutcome.executedCycles()));
        readRamValues(cpu, caseInputs.getProperty(casePrefix + "addresses"), casePrefix, caseResults);
    }

    /** Resets execution and clears RAM while keeping the current program loaded in ROM. */
    private static void resetMachine(CPUEmulator cpu) throws VariableException {
        cpu.restart();

        // restart() leaves ordinary RAM intact. Clear all cells, including screen and keyboard memory.
        for (int address = 0; address < Definitions.RAM_SIZE; address++) {
            cpu.setValue("RAM[" + address + "]", "0");
        }
    }

    /** Sets the initial RAM and registers for one case without executing any setup instructions. */
    private static void initializeMachine(CPUEmulator cpu, Properties caseInputs, String casePrefix, int caseIndex)
            throws VariableException {
        String ramPrefix = casePrefix + "initial.";
        for (String property : caseInputs.stringPropertyNames()) {
            if (property.startsWith(ramPrefix)) {
                String address = property.substring(ramPrefix.length());
                cpu.setValue("RAM[" + address + "]", caseInputs.getProperty(property));
            }
        }
        // Change A and D between cases to catch mappings that assume a particular starting value.
        cpu.setValue("A", Integer.toString(17 + caseIndex));
        cpu.setValue("D", Integer.toString(-23 - caseIndex));
        cpu.setValue("PC", caseInputs.getProperty(casePrefix + "entryPc"));
    }

    /**
     * Runs CPU cycles until the program stops, exhausts its cycle limit or attempts an invalid operation.
     * The instruction at the stop address is not executed.
     */
    private static ExecutionOutcome executeUntilExit(CPUEmulator cpu, int entryPc, int stopPc, int cycleLimit)
            throws CommandException, VariableException {
        int executedCycles = 0;
        int programCounter = Integer.parseInt(cpu.getValue("PC"));
        while (programCounter >= entryPc && programCounter < stopPc && executedCycles < cycleLimit) {
            try {
                cpu.doCommand(new String[] {"ticktock"});
            } catch (ProgramException exception) {
                int failedProgramCounter = Integer.parseInt(cpu.getValue("PC"));
                ExecutionOutcome failedExecution =
                        new ExecutionOutcome("PROGRAM_ERROR", failedProgramCounter, executedCycles);
                return failedExecution;
            }
            executedCycles++;
            programCounter = Integer.parseInt(cpu.getValue("PC"));
        }

        // Only the exact stopping address counts as successful completion.
        String stopReason = "INVALID_PC";
        if (programCounter == stopPc) {
            stopReason = "COMPLETED";
        } else if (programCounter >= entryPc && programCounter < stopPc && executedCycles == cycleLimit) {
            stopReason = "CYCLE_LIMIT_EXCEEDED";
        }
        ExecutionOutcome executionOutcome = new ExecutionOutcome(stopReason, programCounter, executedCycles);
        return executionOutcome;
    }

    /** Records observed RAM values by address so the backend can compare the correct cells. */
    private static void readRamValues(
            CPUEmulator cpu, String addressesToRead, String casePrefix, Properties caseResults)
            throws VariableException {
        for (String address : addressesToRead.split(",")) {
            caseResults.setProperty(casePrefix + "ram." + address, cpu.getValue("RAM[" + address + "]"));
        }
    }

    /** Keeps one CPU run's stopping reason, observed position and completed cycle count together. */
    private record ExecutionOutcome(String stopReason, int programCounter, int executedCycles) {}
}
