package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout.*;
import static dev.yazzin.backend.nand2tetris.domain.service.mapping.FunctionMappingProgramService.*;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Creates function command test modules and RAM expectations for local initialization, calls and returns. */
@RequiredArgsConstructor
public final class FunctionMappingTestCaseService {
    public static final Set<String> SUPPORTED_PATTERNS = Set.of("function {} {}", "call {} {}", "return");

    private static final String MODULE_NAME = "MappingFunction";
    private static final List<String> FUNCTION_NAMES = List.of("Main.compute", "Helper.run");
    private static final List<Integer> OPERAND_COUNTS = List.of(0, 1, 3);
    private static final List<Integer> RETURN_ARGUMENT_COUNTS = List.of(0, 3);
    private static final List<Integer> RETURN_LOCAL_COUNTS = List.of(0, 2);
    private static final List<Integer> RETURN_VALUES = List.of(0, 1, -1, 32767, -32768);
    private static final List<String> RETURN_LABELS = List.of(FIRST_RETURN_LABEL, SECOND_RETURN_LABEL);
    private static final List<MemoryTestLayout> CALLER_LAYOUTS =
            List.of(new MemoryTestLayout(256, 240, 232, 3000, 4000), new MemoryTestLayout(400, 360, 340, 7000, 8000));

    private static final int STACK_SENTINEL = 700;
    private static final int CALLEE_POINTER_OFFSET = 500;

    @NonNull
    private final MappingRamPreparationService mappingRamPreparationService;

    /** Varies function names and operand counts while keeping return as one program with several saved frames. */
    public List<VmModule> createTestModules(String patternKey) {
        if (patternKey.equals("return")) {
            VmInstruction returnInstruction = new VmInstruction.Return();
            VmModule returnModule = createTestModule(returnInstruction);
            List<VmModule> testModules = List.of(returnModule);
            return testModules;
        }

        // Include empty, single-slot and multi-slot local or argument lists.
        List<VmModule> testModules = new ArrayList<>();
        for (String functionName : FUNCTION_NAMES) {
            for (int operandCount : OPERAND_COUNTS) {
                VmInstruction testInstruction = createFunctionOrCallInstruction(patternKey, functionName, operandCount);
                VmModule testModule = createTestModule(testInstruction);
                testModules.add(testModule);
            }
        }
        List<VmModule> testModuleSnapshot = List.copyOf(testModules);
        return testModuleSnapshot;
    }

    /** Applies the selected function name and count to the command represented by the mapping pattern. */
    private VmInstruction createFunctionOrCallInstruction(String patternKey, String functionName, int operandCount) {
        VmInstruction testInstruction = switch (patternKey) {
            case "function {} {}" -> new VmInstruction.Function(functionName, operandCount);
            case "call {} {}" -> new VmInstruction.Call(functionName, operandCount);
            default -> throw new IllegalArgumentException("Unsupported function pattern: " + patternKey);
        };
        return testInstruction;
    }

    /** Places the tested command first and reserves the fixed test code's function and continuation names. */
    private VmModule createTestModule(VmInstruction testInstruction) {
        List<VmInstruction> instructions = new ArrayList<>();
        instructions.add(testInstruction);

        // Calls need a declared target for symbol checks, but only the first instruction is translated.
        if (testInstruction instanceof VmInstruction.Call call) {
            VmInstruction functionDeclaration = new VmInstruction.Function(call.functionName(), 0);
            instructions.add(functionDeclaration);
        }

        // Keep mapping-internal labels separate from all fixed test labels.
        List<String> fixtureLabels =
                List.of(EXIT_LABEL, CALL_CONTINUATION_LABEL, FIRST_RETURN_LABEL, SECOND_RETURN_LABEL);
        for (String fixtureLabel : fixtureLabels) {
            VmInstruction labelDeclaration = new VmInstruction.Label(fixtureLabel);
            instructions.add(labelDeclaration);
        }

        VmModule testModule = new VmModule(MODULE_NAME, instructions);
        return testModule;
    }

    /** Selects RAM cases for the command, using assembled ROM labels for saved return addresses. */
    public List<MappingTestCase> createTestCases(VmModule testModule, Map<String, Integer> labelAddresses) {
        VmInstruction testInstruction = testModule.instructions().getFirst();
        List<MappingTestCase> testCases = switch (testInstruction) {
            case VmInstruction.Function function -> createFunctionCases(function);
            case VmInstruction.Call call -> createCallCases(call);
            case VmInstruction.Return ignored -> createReturnCases(labelAddresses);
            default -> throw new IllegalArgumentException("Expected a function, call or return instruction");
        };
        return testCases;
    }

    /** Checks local initialization at two stack positions without changing the existing segment pointers. */
    private List<MappingTestCase> createFunctionCases(VmInstruction.Function function) {
        List<MappingTestCase> testCases = new ArrayList<>();
        for (MemoryTestLayout callerLayout : CALLER_LAYOUTS) {
            MappingTestCase testCase = createFunctionCase(function, callerLayout);
            testCases.add(testCase);
        }
        List<MappingTestCase> testCaseSnapshot = List.copyOf(testCases);
        return testCaseSnapshot;
    }

    /** Starts with nonzero local slots and expects exactly the declared number of zero values on the stack. */
    private MappingTestCase createFunctionCase(VmInstruction.Function function, MemoryTestLayout memoryLayout) {
        // A function starts with LCL at SP. Existing stack cells belong to its caller.
        int stackPointer = memoryLayout.stackPointer();
        Map<Integer, Integer> initialRamValues = mappingRamPreparationService.createInitialRamValues(memoryLayout);
        initialRamValues.put(LOCAL_POINTER_ADDRESS, stackPointer);
        for (int localIndex = 0; localIndex <= function.localCount(); localIndex++) {
            initialRamValues.put(stackPointer + localIndex, STACK_SENTINEL + localIndex);
        }

        // Zero only the new local slots and preserve the cell immediately above them.
        Map<Integer, Integer> expectedRamValues =
                mappingRamPreparationService.createPreservedRamExpectations(initialRamValues);
        int expectedStackPointer = stackPointer + function.localCount();
        expectedRamValues.put(STACK_POINTER_ADDRESS, expectedStackPointer);
        for (int localIndex = 0; localIndex < function.localCount(); localIndex++) {
            expectedRamValues.put(stackPointer + localIndex, 0);
        }

        String caseName =
                "function " + function.functionName() + " locals=" + function.localCount() + " stack=" + stackPointer;
        MappingTestCase testCase = new MappingTestCase(caseName, initialRamValues, expectedRamValues);
        return testCase;
    }

    /** Checks the call frame and argument base at two caller stack positions. */
    private List<MappingTestCase> createCallCases(VmInstruction.Call call) {
        List<MappingTestCase> testCases = new ArrayList<>();
        for (MemoryTestLayout callerLayout : CALLER_LAYOUTS) {
            MappingTestCase testCase = createCallCase(call, callerLayout);
            testCases.add(testCase);
        }
        List<MappingTestCase> testCaseSnapshot = List.copyOf(testCases);
        return testCaseSnapshot;
    }

    /** Expects the five saved frame words, the callee's pointers and one visit to both call destinations. */
    private MappingTestCase createCallCase(VmInstruction.Call call, MemoryTestLayout callerLayout) {
        // Reserve nonzero cells for the saved frame and a guard above its final stack pointer.
        int callerStackPointer = callerLayout.stackPointer();
        int calleeFrameBase = callerStackPointer + FRAME_SIZE;
        Map<Integer, Integer> initialRamValues = mappingRamPreparationService.createInitialRamValues(callerLayout);
        for (int frameOffset = 0; frameOffset <= FRAME_SIZE; frameOffset++) {
            initialRamValues.put(callerStackPointer + frameOffset, STACK_SENTINEL + frameOffset);
        }
        initialRamValues.put(PATH_RESULT_ADDRESS, 0);
        initialRamValues.put(CALL_CONTINUATION_ADDRESS, 0);

        // Preserve arguments and save the caller's four segment pointers in their defined frame order.
        Map<Integer, Integer> expectedRamValues =
                mappingRamPreparationService.createPreservedRamExpectations(initialRamValues);
        expectedRamValues.put(STACK_POINTER_ADDRESS, calleeFrameBase);
        expectedRamValues.put(LOCAL_POINTER_ADDRESS, calleeFrameBase);
        expectedRamValues.put(ARGUMENT_POINTER_ADDRESS, callerStackPointer - call.argumentCount());
        expectedRamValues.put(callerStackPointer + 1, callerLayout.localBaseAddress());
        expectedRamValues.put(callerStackPointer + 2, callerLayout.argumentBaseAddress());
        expectedRamValues.put(callerStackPointer + 3, callerLayout.thisBaseAddress());
        expectedRamValues.put(callerStackPointer + 4, callerLayout.thatBaseAddress());

        // The fixed callee follows the saved return address, so its validity is checked through execution.
        expectedRamValues.remove(callerStackPointer);
        expectedRamValues.put(PATH_RESULT_ADDRESS, 1);
        expectedRamValues.put(CALL_CONTINUATION_ADDRESS, 1);

        String caseName =
                "call " + call.functionName() + " arguments=" + call.argumentCount() + " stack=" + callerStackPointer;
        MappingTestCase testCase = new MappingTestCase(caseName, initialRamValues, expectedRamValues);
        return testCase;
    }

    /** Combines signed return values and caller layouts before selecting argument counts and destinations. */
    private List<MappingTestCase> createReturnCases(Map<String, Integer> labelAddresses) {
        List<MappingTestCase> testCases = new ArrayList<>();
        for (int returnValue : RETURN_VALUES) {
            for (MemoryTestLayout callerLayout : CALLER_LAYOUTS) {
                List<MappingTestCase> layoutCases =
                        createReturnCasesForLayout(callerLayout, returnValue, labelAddresses);
                testCases.addAll(layoutCases);
            }
        }
        List<MappingTestCase> testCaseSnapshot = List.copyOf(testCases);
        return testCaseSnapshot;
    }

    /** Varies the active callee's local and argument counts independently of the caller's stack position. */
    private List<MappingTestCase> createReturnCasesForLayout(
            MemoryTestLayout callerLayout, int returnValue, Map<String, Integer> labelAddresses) {
        List<MappingTestCase> testCases = new ArrayList<>();
        for (int localCount : RETURN_LOCAL_COUNTS) {
            for (int argumentCount : RETURN_ARGUMENT_COUNTS) {
                List<MappingTestCase> destinationCases = createReturnDestinationCases(
                        callerLayout, localCount, argumentCount, returnValue, labelAddresses);
                testCases.addAll(destinationCases);
            }
        }
        return testCases;
    }

    /** Uses two assembled return destinations for each prepared callee frame. */
    private List<MappingTestCase> createReturnDestinationCases(
            MemoryTestLayout callerLayout,
            int localCount,
            int argumentCount,
            int returnValue,
            Map<String, Integer> labelAddresses) {
        List<MappingTestCase> testCases = new ArrayList<>();
        for (String returnLabel : RETURN_LABELS) {
            int returnAddress = labelAddresses.get(returnLabel);
            int expectedPathResult =
                    returnLabel.equals(FIRST_RETURN_LABEL) ? FIRST_RETURN_RESULT : SECOND_RETURN_RESULT;
            MappingTestCase testCase = createReturnCase(
                    callerLayout, localCount, argumentCount, returnValue, returnAddress, expectedPathResult);
            testCases.add(testCase);
        }
        return testCases;
    }

    /** Prepares an active callee frame and expects the result and restored caller state after return. */
    private MappingTestCase createReturnCase(
            MemoryTestLayout callerLayout,
            int localCount,
            int argumentCount,
            int returnValue,
            int returnAddress,
            int expectedPathResult) {
        // Place the callee's locals and return value above the five saved frame words.
        int callerStackPointer = callerLayout.stackPointer();
        int calleeFrameBase = callerStackPointer + FRAME_SIZE;
        int calleeStackPointer = calleeFrameBase + localCount + 1;
        int returnDestination = callerStackPointer - argumentCount;
        Map<Integer, Integer> initialRamValues = mappingRamPreparationService.createInitialRamValues(callerLayout);
        for (int stackAddress = callerStackPointer; stackAddress <= calleeStackPointer + 1; stackAddress++) {
            initialRamValues.put(stackAddress, STACK_SENTINEL + stackAddress - callerStackPointer);
        }

        // Keep the current segment pointers distinct from the caller's saved pointers.
        initialRamValues.put(STACK_POINTER_ADDRESS, calleeStackPointer);
        initialRamValues.put(LOCAL_POINTER_ADDRESS, calleeFrameBase);
        initialRamValues.put(ARGUMENT_POINTER_ADDRESS, returnDestination);
        initialRamValues.put(THIS_POINTER_ADDRESS, callerLayout.thisBaseAddress() + CALLEE_POINTER_OFFSET);
        initialRamValues.put(THAT_POINTER_ADDRESS, callerLayout.thatBaseAddress() + CALLEE_POINTER_OFFSET);
        initialRamValues.put(callerStackPointer, returnAddress);
        initialRamValues.put(callerStackPointer + 1, callerLayout.localBaseAddress());
        initialRamValues.put(callerStackPointer + 2, callerLayout.argumentBaseAddress());
        initialRamValues.put(callerStackPointer + 3, callerLayout.thisBaseAddress());
        initialRamValues.put(callerStackPointer + 4, callerLayout.thatBaseAddress());
        initialRamValues.put(calleeStackPointer - 1, returnValue);
        initialRamValues.put(PATH_RESULT_ADDRESS, 0);

        // Restore the caller's pointers and replace the arguments with one result value.
        Map<Integer, Integer> expectedRamValues =
                mappingRamPreparationService.createPreservedRamExpectations(initialRamValues);
        expectedRamValues.put(STACK_POINTER_ADDRESS, returnDestination + 1);
        expectedRamValues.put(LOCAL_POINTER_ADDRESS, callerLayout.localBaseAddress());
        expectedRamValues.put(ARGUMENT_POINTER_ADDRESS, callerLayout.argumentBaseAddress());
        expectedRamValues.put(THIS_POINTER_ADDRESS, callerLayout.thisBaseAddress());
        expectedRamValues.put(THAT_POINTER_ADDRESS, callerLayout.thatBaseAddress());
        expectedRamValues.put(returnDestination, returnValue);
        expectedRamValues.put(PATH_RESULT_ADDRESS, expectedPathResult);

        // The consumed arguments, frame, locals and return operand lie beyond the caller's active stack.
        for (int releasedAddress = returnDestination + 1; releasedAddress < calleeStackPointer; releasedAddress++) {
            expectedRamValues.remove(releasedAddress);
        }

        String caseName = "return value=" + returnValue + " arguments=" + argumentCount + " locals=" + localCount
                + " frame=" + calleeFrameBase + " target=" + returnAddress;
        MappingTestCase testCase = new MappingTestCase(caseName, initialRamValues, expectedRamValues);
        return testCase;
    }
}
