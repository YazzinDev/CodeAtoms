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

/** Runs a binary program with each case's initial RAM and writes the actual RAM values for backend comparison. */
public final class CpuEmulatorWorker {
    private CpuEmulatorWorker() {}

    /** Reads the case input file, runs each case and writes its observed values to the result file. */
    public static void main(String[] arguments)
            throws IOException, CommandException, ProgramException, VariableException {
        Properties inputs = new Properties();
        try (InputStream input = Files.newInputStream(Path.of(arguments[0]))) {
            inputs.load(input);
        }

        CPUEmulator cpu = createCpuWithProgram(Path.of(inputs.getProperty("program")));
        Properties results = new Properties();
        int caseCount = Integer.parseInt(inputs.getProperty("caseCount"));
        for (int caseIndex = 0; caseIndex < caseCount; caseIndex++) {
            executeCase(cpu, inputs, results, caseIndex);
        }
        results.setProperty("caseCount", Integer.toString(caseCount));
        try (OutputStream output = Files.newOutputStream(Path.of(arguments[1]))) {
            results.store(output, null);
        }
    }

    /** Loads the request's binary program into the CPU shared by its test cases. */
    private static CPUEmulator createCpuWithProgram(Path programFile)
            throws CommandException, ProgramException, VariableException {
        CPUEmulator cpu = new CPUEmulator();
        cpu.setAnimationMode(HackController.NO_DISPLAY_CHANGES);
        cpu.setWorkingDir(programFile.getParent().toFile());
        cpu.doCommand(new String[] {"load", programFile.getFileName().toString()});
        return cpu;
    }

    /** Runs one case with fresh RAM and registers, then records RAM values and the reason execution stopped. */
    private static void executeCase(CPUEmulator cpu, Properties inputs, Properties results, int caseIndex)
            throws CommandException, ProgramException, VariableException {
        resetMachine(cpu);
        String prefix = "case." + caseIndex + ".";
        initializeMachine(cpu, inputs, prefix, caseIndex);
        int stopPc = Integer.parseInt(inputs.getProperty("stopPc"));
        int cycleLimit = Integer.parseInt(inputs.getProperty("cycleLimit"));
        int cycles = executeUntilExit(cpu, stopPc, cycleLimit);
        int actualPc = Integer.parseInt(cpu.getValue("PC"));

        // Reaching stopPc means the mapping finished. Other stopping points must remain failed cases.
        String stopReason = "INVALID_PC";
        if (actualPc == stopPc) {
            stopReason = "COMPLETED";
        } else if (actualPc >= 0 && actualPc < stopPc && cycles == cycleLimit) {
            stopReason = "CYCLE_LIMIT_EXCEEDED";
        }
        results.setProperty(prefix + "stopReason", stopReason);
        results.setProperty(prefix + "pc", Integer.toString(actualPc));
        results.setProperty(prefix + "cycles", Integer.toString(cycles));
        readRamValues(cpu, inputs.getProperty(prefix + "addresses"), prefix, results);
    }

    /** Resets execution and clears RAM while keeping the request's program loaded in ROM. */
    private static void resetMachine(CPUEmulator cpu) throws VariableException {
        cpu.restart();

        // restart() leaves ordinary RAM intact. Clear all cells, including screen and keyboard memory.
        for (int address = 0; address < Definitions.RAM_SIZE; address++) {
            cpu.setValue("RAM[" + address + "]", "0");
        }
    }

    /** Sets the initial RAM and registers for one case without executing any setup instructions. */
    private static void initializeMachine(CPUEmulator cpu, Properties inputs, String prefix, int caseIndex)
            throws VariableException {
        String ramPrefix = prefix + "initial.";
        for (String property : inputs.stringPropertyNames()) {
            if (property.startsWith(ramPrefix)) {
                String address = property.substring(ramPrefix.length());
                cpu.setValue("RAM[" + address + "]", inputs.getProperty(property));
            }
        }
        // Change A and D between cases to catch mappings that assume a particular starting value.
        cpu.setValue("A", Integer.toString(17 + caseIndex));
        cpu.setValue("D", Integer.toString(-23 - caseIndex));
        cpu.setValue("PC", "0");
    }

    /**
     * Runs CPU cycles until PC reaches the stop address, leaves the program or exhausts the cycle limit.
     * The instruction at the stop address is not executed.
     */
    private static int executeUntilExit(CPUEmulator cpu, int stopPc, int cycleLimit)
            throws CommandException, ProgramException, VariableException {
        int cycles = 0;
        int programCounter = Integer.parseInt(cpu.getValue("PC"));
        while (programCounter >= 0 && programCounter < stopPc && cycles < cycleLimit) {
            cpu.doCommand(new String[] {"ticktock"});
            cycles++;
            programCounter = Integer.parseInt(cpu.getValue("PC"));
        }
        return cycles;
    }

    /** Records observed RAM values by address so the backend can compare the correct cells. */
    private static void readRamValues(CPUEmulator cpu, String addresses, String prefix, Properties results)
            throws VariableException {
        for (String address : addresses.split(",")) {
            results.setProperty(prefix + "ram." + address, cpu.getValue("RAM[" + address + "]"));
        }
    }
}
