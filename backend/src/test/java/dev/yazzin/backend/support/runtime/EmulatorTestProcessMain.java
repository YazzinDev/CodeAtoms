package dev.yazzin.backend.support.runtime;

import static dev.yazzin.backend.support.runtime.EmulatorProcessProtocol.OBSERVED_RAM_VALUES_PREFIX;

import Hack.CPUEmulator.CPUEmulator;
import Hack.Controller.CommandException;
import Hack.Controller.HackController;
import Hack.Controller.HackSimulator;
import Hack.Controller.ProgramException;
import Hack.Controller.VariableException;
import Hack.VMEmulator.VMEmulator;
import java.io.PrintStream;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

/** Executes programs with the official emulator API and sends observed RAM values to the parent test process. */
public final class EmulatorTestProcessMain {
    private EmulatorTestProcessMain() {}

    /** Runs the supplied program and writes one RAM response to stdout after all requested steps succeed. */
    public static void main(String[] arguments) throws CommandException, ProgramException, VariableException {
        PrintStream ramValueOutput = System.out;
        // Official tool messages go to stderr so stdout contains only the completed RAM response.
        System.setOut(System.err);
        HackSimulator emulator = createEmulator(arguments[0]);
        Path programPath = Path.of(arguments[1]);
        int instructionCount = Integer.parseInt(arguments[2]);
        String initialRamEntries = arguments[3];
        List<Integer> observedRamAddresses = parseRamAddresses(arguments[4]);
        loadProgram(emulator, programPath);
        initializeRamValues(emulator, initialRamEntries);
        executeInstructions(emulator, instructionCount);
        List<Integer> observedRamValues = readObservedRamValues(emulator, observedRamAddresses);
        ramValueOutput.println(OBSERVED_RAM_VALUES_PREFIX
                + observedRamValues.stream().map(String::valueOf).collect(Collectors.joining(",")));
    }

    /** Uses headless emulator instances with display updates disabled during instruction execution. */
    private static HackSimulator createEmulator(String emulatorKind) {
        HackSimulator emulator = switch (emulatorKind) {
            case "vm" -> new VMEmulator();
            case "cpu" -> new CPUEmulator();
            default -> throw new IllegalArgumentException("Unknown emulator kind: " + emulatorKind);
        };
        emulator.setAnimationMode(HackController.NO_DISPLAY_CHANGES);
        return emulator;
    }

    /** The official load command reads a VM directory or one assembly/binary file relative to workingDir. */
    private static void loadProgram(HackSimulator emulator, Path programPath)
            throws CommandException, ProgramException, VariableException {
        if (emulator instanceof VMEmulator) {
            emulator.setWorkingDir(programPath.toFile());
            emulator.doCommand(new String[] {"load"});
            return;
        }
        emulator.setWorkingDir(programPath.getParent().toFile());
        emulator.doCommand(new String[] {"load", programPath.getFileName().toString()});
    }

    /** Sets the caller's address=value entries after loading, which can initialize emulator RAM itself. */
    private static void initializeRamValues(HackSimulator emulator, String initialRamEntries) throws VariableException {
        if (initialRamEntries.isEmpty()) {
            return;
        }
        for (String ramEntry : initialRamEntries.split(",")) {
            String[] addressAndValue = ramEntry.split("=");
            emulator.setValue("RAM[" + addressAndValue[0] + "]", addressAndValue[1]);
        }
    }

    /** Executes the requested number of VM instructions or complete CPU clock cycles through the official API. */
    private static void executeInstructions(HackSimulator emulator, int instructionCount)
            throws CommandException, ProgramException, VariableException {
        String[] stepCommand = {emulator instanceof VMEmulator ? "vmstep" : "ticktock"};
        for (int instructionIndex = 0; instructionIndex < instructionCount; instructionIndex++) {
            emulator.doCommand(stepCommand);
        }
    }

    /** Keeps requested address order and duplicates when reading the process argument. */
    private static List<Integer> parseRamAddresses(String observedRamAddresses) {
        if (observedRamAddresses.isEmpty()) {
            return List.of();
        }
        return Arrays.stream(observedRamAddresses.split(","))
                .map(Integer::parseInt)
                .toList();
    }

    /** Reads signed RAM contents directly from the official emulator in the caller's address order. */
    private static List<Integer> readObservedRamValues(HackSimulator emulator, List<Integer> observedRamAddresses)
            throws VariableException {
        List<Integer> observedRamValues = new ArrayList<>();
        for (int ramAddress : observedRamAddresses) {
            observedRamValues.add(Integer.parseInt(emulator.getValue("RAM[" + ramAddress + "]")));
        }
        return List.copyOf(observedRamValues);
    }
}
