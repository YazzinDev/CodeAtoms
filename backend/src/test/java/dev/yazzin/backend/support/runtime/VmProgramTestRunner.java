package dev.yazzin.backend.support.runtime;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmProgram;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmProgramAssemblyService;
import dev.yazzin.backend.nand2tetris.infrastructure.os.OsVmModuleLoader;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Runs VM modules in the official emulator and reads function results and requested RAM values. */
public final class VmProgramTestRunner {
    // These RAM addresses are part of the test protocol. Fixtures must reserve these cells and the output range.

    /** RAM cell set to 1 after the function returns or the complete-program fixture finishes its work. */
    private static final int COMPLETION_ADDRESS = 8190;

    /** RAM cell holding the function's return value or the result written by a complete-program fixture. */
    private static final int RETURN_VALUE_ADDRESS = 8191;

    /** RAM cell holding the next scripted Keyboard.readInt input index. Index 0 selects the first value. */
    private static final int INTEGER_INPUT_COUNTER_ADDRESS = 8980;

    /** RAM cell holding the next scripted Keyboard.keyPressed input index. Index 0 selects the first value. */
    private static final int KEY_INPUT_COUNTER_ADDRESS = 8981;

    /** RAM cell counting recorded Output.printInt arguments and selecting the next free output slot. */
    private static final int OUTPUT_COUNT_ADDRESS = 8999;

    /** First RAM cell for Output.printInt arguments. Each argument is stored at this address plus the output count. */
    private static final int OUTPUT_START_ADDRESS = 9000;

    /**
     * Number of VM instructions executed before reading RAM, including OS initialization and the final wait loop.
     * The completion marker must be set within this budget.
     */
    private static final int VM_INSTRUCTION_BUDGET = 10_000_000;

    /** Index in the returned RAM value list. Index 0 holds the completion marker and index 1 the return value. */
    private static final int RETURN_VALUE_INDEX = 1;

    /** First index of the requested RAM values in the response list, after the completion marker and return value. */
    private static final int OBSERVED_RAM_START_INDEX = 2;

    private static final VmProgramAssemblyService VM_PROGRAM_ASSEMBLY_SERVICE =
            new VmProgramAssemblyService(new OsVmModuleLoader().loadModules());

    /** Calls one VM function after OS initialization, with optional scripted keyboard input. */
    public VmExecutionResult runFunction(
            Path directory,
            List<RenderedVmModule> projectModules,
            String functionName,
            List<Integer> functionArguments,
            Map<Integer, Integer> initialRamValues,
            List<Integer> observedRamAddresses,
            List<Integer> scriptedIntegerInputs,
            List<Integer> scriptedKeyInputs)
            throws IOException, InterruptedException {
        writeFunctionProgram(
                directory, projectModules, functionName, functionArguments, scriptedIntegerInputs, scriptedKeyInputs);
        return executeVmProgram(directory, initialRamValues, observedRamAddresses);
    }

    /** Runs supplied modules with their own Sys.init and reads the result markers written by the fixture. */
    public VmExecutionResult runCompleteProgram(
            Path directory, List<RenderedVmModule> programModules, List<Integer> observedRamAddresses)
            throws IOException, InterruptedException {
        writeVmModules(directory, programModules);
        return executeVmProgram(directory, Map.of(), observedRamAddresses);
    }

    /** Uses production OS class replacement and adapts only library copies for function tests. */
    private void writeFunctionProgram(
            Path directory,
            List<RenderedVmModule> projectModules,
            String functionName,
            List<Integer> functionArguments,
            List<Integer> scriptedIntegerInputs,
            List<Integer> scriptedKeyInputs)
            throws IOException {
        VmProgram vmProgram = VM_PROGRAM_ASSEMBLY_SERVICE.assembleVmProgram(projectModules);
        writeVmModules(directory, vmProgram.projectModules());
        for (RenderedVmModule libraryModule : vmProgram.libraryModules()) {
            String moduleName = libraryModule.module().moduleName();
            String libraryText = adaptOsModuleForFunctionCall(
                    moduleName,
                    libraryModule.text(),
                    functionName,
                    functionArguments,
                    scriptedIntegerInputs,
                    scriptedKeyInputs);
            String testHeader = "// OS VM source from the application resources.\n"
                    + "// Test adaptations apply only to this temporary copy.\n";
            writeVmModule(directory, moduleName, testHeader + libraryText);
        }
    }

    /** Writes each supplied module unchanged so its static variables keep their module namespace. */
    private void writeVmModules(Path directory, List<RenderedVmModule> vmModules) throws IOException {
        for (RenderedVmModule vmModule : vmModules) {
            writeVmModule(directory, vmModule.module().moduleName(), vmModule.text());
        }
    }

    /** Uses the VM module name as the emulator filename to preserve static variable ownership. */
    private void writeVmModule(Path directory, String moduleName, String vmText) throws IOException {
        Files.writeString(directory.resolve(moduleName + ".vm"), vmText);
    }

    /** Retains OS algorithms while supplying a callable test entry point and observable input and output. */
    private String adaptOsModuleForFunctionCall(
            String moduleName,
            String vmText,
            String functionName,
            List<Integer> functionArguments,
            List<Integer> scriptedIntegerInputs,
            List<Integer> scriptedKeyInputs) {
        return switch (moduleName) {
            case "Sys" -> createFunctionEntryModule(vmText, functionName, functionArguments);
            case "Output" ->
                vmText.replace("function Output.printInt ", "function Output.originalPrintInt ") + "\n"
                        + createPrintIntRecorder();
            case "Keyboard" -> replaceScriptedKeyboardFunctions(vmText, scriptedIntegerInputs, scriptedKeyInputs);
            default -> vmText;
        };
    }

    /** Keeps bundled OS initialization and replaces the Main.main call with the requested test call. */
    private String createFunctionEntryModule(
            String sysModuleText, String functionName, List<Integer> functionArguments) {
        int mainCallOffset = sysModuleText.indexOf("call Main.main 0");
        int haltFunctionOffset = sysModuleText.indexOf("function Sys.halt ");
        String osInitialization = sysModuleText.substring(0, mainCallOffset);
        String remainingSysFunctions = sysModuleText.substring(haltFunctionOffset);
        return osInitialization
                + createFunctionCallWithResultCapture(functionName, functionArguments)
                + createCompletionMarkerAndLoop()
                + remainingSysFunctions;
    }

    /** Calls the requested function and stores its return value in the test result cell. */
    private String createFunctionCallWithResultCapture(String functionName, List<Integer> functionArguments) {
        // Keep the result address below the arguments so it remains on the stack after the function returns.
        StringBuilder vmCode = new StringBuilder("push constant " + RETURN_VALUE_ADDRESS + "\n");

        // Push arguments in order so the function receives them as argument 0, argument 1 and so on.
        for (int functionArgument : functionArguments) {
            vmCode.append("push constant ").append(functionArgument).append('\n');
        }

        // The returned value sits above the saved address, forming the two arguments for Memory.poke.
        // pop temp 0 discards Memory.poke's own return value.
        // EmulatorTestProcessMain.readObservedRamValues() later reads the result from RETURN_VALUE_ADDRESS.
        vmCode.append("""
                call %s %d
                call Memory.poke 2
                pop temp 0
                """.formatted(functionName, functionArguments.size()));
        return vmCode.toString();
    }

    /** Marks a returned test call and waits without entering unrelated VM instructions. */
    private String createCompletionMarkerAndLoop() {
        return """
                push constant %d
                push constant 1
                call Memory.poke 2
                pop temp 0
                label DONE
                goto DONE
                """.formatted(COMPLETION_ADDRESS);
    }

    /** Records printInt arguments before forwarding them to the real OS output implementation. */
    private String createPrintIntRecorder() {
        return """
        function Output.printInt 0
        push constant %d
        push constant %d
        call Memory.peek 1
        add
        push argument 0
        call Memory.poke 2
        pop temp 0
        push constant %d
        push constant %d
        call Memory.peek 1
        push constant 1
        add
        call Memory.poke 2
        pop temp 0
        push argument 0
        call Output.originalPrintInt 1
        return
        """.formatted(OUTPUT_START_ADDRESS, OUTPUT_COUNT_ADDRESS, OUTPUT_COUNT_ADDRESS, OUTPUT_COUNT_ADDRESS);
    }

    /** Uses supplied input sequences while leaving unscripted keyboard functions unchanged. */
    private String replaceScriptedKeyboardFunctions(
            String keyboardVmText, List<Integer> scriptedIntegerInputs, List<Integer> scriptedKeyInputs) {
        if (!scriptedIntegerInputs.isEmpty()) {
            keyboardVmText = keyboardVmText.replace("function Keyboard.readInt ", "function Keyboard.originalReadInt ");
            keyboardVmText += "\n"
                    + createScriptedInputFunction(
                            "Keyboard.readInt", INTEGER_INPUT_COUNTER_ADDRESS, scriptedIntegerInputs);
        }
        if (!scriptedKeyInputs.isEmpty()) {
            keyboardVmText =
                    keyboardVmText.replace("function Keyboard.keyPressed ", "function Keyboard.originalKeyPressed ");
            keyboardVmText += "\n"
                    + createScriptedInputFunction("Keyboard.keyPressed", KEY_INPUT_COUNTER_ADDRESS, scriptedKeyInputs);
        }
        return keyboardVmText;
    }

    /** Returns scripted input values once each and zero after the sequence is exhausted. */
    private String createScriptedInputFunction(String functionName, int counterAddress, List<Integer> inputValues) {
        StringBuilder vmCode = new StringBuilder("function " + functionName + " 0\n");
        appendInputSelectionJumps(vmCode, counterAddress, inputValues.size());
        vmCode.append("push constant 0\nreturn\n");
        appendInputReturnCases(vmCode, counterAddress, inputValues);
        return vmCode.toString();
    }

    /** Selects the input value at the current position stored in RAM. */
    private void appendInputSelectionJumps(StringBuilder vmCode, int counterAddress, int inputCount) {
        for (int inputIndex = 0; inputIndex < inputCount; inputIndex++) {
            vmCode.append("""
                    push constant %d
                    call Memory.peek 1
                    push constant %d
                    eq
                    if-goto INPUT_%d
                    """.formatted(counterAddress, inputIndex, inputIndex));
        }
    }

    /** Advances the input position before returning the selected value to the program. */
    private void appendInputReturnCases(StringBuilder vmCode, int counterAddress, List<Integer> inputValues) {
        for (int inputIndex = 0; inputIndex < inputValues.size(); inputIndex++) {
            vmCode.append("""
                    label INPUT_%d
                    push constant %d
                    push constant %d
                    call Memory.poke 2
                    pop temp 0
                    push constant %d
                    return
                    """.formatted(inputIndex, counterAddress, inputIndex + 1, inputValues.get(inputIndex)));
        }
    }

    /**
     * Runs the VM program with the supplied initial RAM values and requires its completion marker.
     * Returns the program result separately from additional RAM values, preserving the requested address order.
     */
    private VmExecutionResult executeVmProgram(
            Path directory, Map<Integer, Integer> initialRamValues, List<Integer> observedRamAddresses)
            throws IOException, InterruptedException {
        // RAM request: Put the two protocol addresses first so their values have fixed positions in the response.
        List<Integer> outputRamAddresses = new ArrayList<>(List.of(COMPLETION_ADDRESS, RETURN_VALUE_ADDRESS));
        outputRamAddresses.addAll(observedRamAddresses);

        // VM execution: The emulator reads the requested cells after the instruction budget, in address-list order.
        List<Integer> outputRamValues =
                EmulatorProcess.runVmProgram(directory, initialRamValues, outputRamAddresses, VM_INSTRUCTION_BUDGET);

        // Completion check: The marker confirms that the test program finished within the instruction budget.
        assertThat(outputRamValues.getFirst())
                .as("Program completion marker after %s VM instructions", VM_INSTRUCTION_BUDGET)
                .isEqualTo(1);

        // Result mapping: RETURN_VALUE_INDEX and its value is present even when no additional RAM addresses were
        // requested.
        // Values from OBSERVED_RAM_START_INDEX onward contain only the caller's additional observations.
        return new VmExecutionResult(
                outputRamValues.get(RETURN_VALUE_INDEX),
                outputRamValues.subList(OBSERVED_RAM_START_INDEX, outputRamValues.size()));
    }
}
