package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import java.util.ArrayList;
import java.util.List;

/** Surrounds one function, call or return mapping with fixed code that exposes its entry and return paths. */
public final class FunctionMappingProgramService {
    static final String EXIT_LABEL = "MappingFunction.exit";
    static final String CALL_CONTINUATION_LABEL = "MappingCall.continue";
    static final String FIRST_RETURN_LABEL = "MappingReturn.first";
    static final String SECOND_RETURN_LABEL = "MappingReturn.second";

    static final int FRAME_SIZE = 5;
    static final int PATH_RESULT_ADDRESS = 16;
    static final int CALL_CONTINUATION_ADDRESS = 17;
    static final int FUNCTION_ENTRY_PROGRAM_COUNTER = 17;
    static final int FIRST_RETURN_RESULT = 1;
    static final int SECOND_RETURN_RESULT = 2;

    /** Builds executable surroundings without requiring mappings for the other function commands. */
    public List<HackInstruction> createExecutionInstructions(
            VmModule testModule, List<HackInstruction> mappingInstructions) {
        VmInstruction testInstruction = testModule.instructions().getFirst();
        List<HackInstruction> executionInstructions = switch (testInstruction) {
            case VmInstruction.Function function ->
                createFunctionInstructions(function.functionName(), mappingInstructions);
            case VmInstruction.Call call -> createCallInstructions(call.functionName(), mappingInstructions);
            case VmInstruction.Return ignored -> createReturnInstructions(mappingInstructions);
            default -> throw new IllegalArgumentException("Expected a function, call or return instruction");
        };
        return executionInstructions;
    }

    /** Enters through the submitted function label so local initialization must follow that label. */
    private List<HackInstruction> createFunctionInstructions(
            String functionName, List<HackInstruction> mappingInstructions) {
        // An undefined function becomes RAM variable 16, below the CPU's entry at ROM address 17.
        List<HackInstruction> instructions = new ArrayList<>();
        HackInstruction functionReference = new HackInstruction.Address(functionName);
        instructions.add(functionReference);
        for (int address = 1; address < FUNCTION_ENTRY_PROGRAM_COUNTER; address++) {
            HackInstruction paddingInstruction = new HackInstruction.Address("0");
            instructions.add(paddingInstruction);
        }

        // Jump into the submitted function and let its initialization reach the stopping instruction.
        appendJump(instructions, functionName);
        instructions.addAll(mappingInstructions);
        return instructions;
    }

    /** Visits a fixed callee and follows the saved return address while retaining the call frame for comparison. */
    private List<HackInstruction> createCallInstructions(
            String functionName, List<HackInstruction> mappingInstructions) {
        // Record continuation only when control returns past the submitted call mapping.
        List<HackInstruction> instructions = new ArrayList<>(mappingInstructions);
        HackInstruction continuationDeclaration = new HackInstruction.Label(CALL_CONTINUATION_LABEL);
        instructions.add(continuationDeclaration);
        appendVisitCount(instructions, CALL_CONTINUATION_ADDRESS);
        appendJump(instructions, EXIT_LABEL);

        // Record the callee visit separately so falling through the mapping cannot pass.
        HackInstruction functionDeclaration = new HackInstruction.Label(functionName);
        instructions.add(functionDeclaration);
        appendVisitCount(instructions, PATH_RESULT_ADDRESS);

        // Follow the frame's saved address without restoring registers or consuming stack cells.
        String frameSize = Integer.toString(FRAME_SIZE);
        HackInstruction frameReference = new HackInstruction.Address("LCL");
        HackInstruction loadFrame = new HackInstruction.Compute("D", "M", "");
        HackInstruction frameSizeReference = new HackInstruction.Address(frameSize);
        HackInstruction locateReturnAddress = new HackInstruction.Compute("A", "D-A", "");
        HackInstruction loadReturnAddress = new HackInstruction.Compute("A", "M", "");
        HackInstruction returnToCaller = new HackInstruction.Compute("", "0", "JMP");
        instructions.addAll(List.of(
                frameReference, loadFrame, frameSizeReference, locateReturnAddress, loadReturnAddress, returnToCaller));

        HackInstruction exitDeclaration = new HackInstruction.Label(EXIT_LABEL);
        instructions.add(exitDeclaration);
        return instructions;
    }

    /** Gives two saved return addresses distinct results and leaves fallthrough without a successful result. */
    private List<HackInstruction> createReturnInstructions(List<HackInstruction> mappingInstructions) {
        // A return must leave the mapping through the saved address instead of falling through.
        List<HackInstruction> instructions = new ArrayList<>(mappingInstructions);
        appendJump(instructions, EXIT_LABEL);

        // The first continuation records its path and skips the other continuation.
        HackInstruction firstReturnDeclaration = new HackInstruction.Label(FIRST_RETURN_LABEL);
        instructions.add(firstReturnDeclaration);
        appendPathResult(instructions, FIRST_RETURN_RESULT);
        appendJump(instructions, EXIT_LABEL);

        // The second continuation has a different result to detect a fixed return destination.
        HackInstruction secondReturnDeclaration = new HackInstruction.Label(SECOND_RETURN_LABEL);
        instructions.add(secondReturnDeclaration);
        appendPathResult(instructions, SECOND_RETURN_RESULT);

        HackInstruction exitDeclaration = new HackInstruction.Label(EXIT_LABEL);
        instructions.add(exitDeclaration);
        return instructions;
    }

    /** Counts visits without changing the VM stack or segment pointers. */
    private void appendVisitCount(List<HackInstruction> instructions, int counterAddress) {
        String counterAddressText = Integer.toString(counterAddress);
        HackInstruction counterReference = new HackInstruction.Address(counterAddressText);
        HackInstruction incrementCounter = new HackInstruction.Compute("M", "M+1", "");
        instructions.addAll(List.of(counterReference, incrementCounter));
    }

    /** Records which saved return destination the submitted mapping reaches. */
    private void appendPathResult(List<HackInstruction> instructions, int pathResult) {
        String resultValue = Integer.toString(pathResult);
        String resultAddress = Integer.toString(PATH_RESULT_ADDRESS);
        HackInstruction resultConstant = new HackInstruction.Address(resultValue);
        HackInstruction loadResult = new HackInstruction.Compute("D", "A", "");
        HackInstruction resultReference = new HackInstruction.Address(resultAddress);
        HackInstruction storeResult = new HackInstruction.Compute("M", "D", "");
        instructions.addAll(List.of(resultConstant, loadResult, resultReference, storeResult));
    }

    /** Connects fixed test blocks independently of the submitted mapping. */
    private void appendJump(List<HackInstruction> instructions, String targetLabel) {
        HackInstruction targetReference = new HackInstruction.Address(targetLabel);
        HackInstruction unconditionalJump = new HackInstruction.Compute("", "0", "JMP");
        instructions.addAll(List.of(targetReference, unconditionalJump));
    }
}
