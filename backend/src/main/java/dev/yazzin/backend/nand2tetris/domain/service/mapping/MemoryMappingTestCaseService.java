package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout.*;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout;
import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Creates one-command push and pop programs and their initial and expected RAM for mapping validation. */
@RequiredArgsConstructor
public final class MemoryMappingTestCaseService {
    public static final Set<String> SUPPORTED_PATTERNS = Set.of(
            "push constant {}",
            "push local {}",
            "push argument {}",
            "push this {}",
            "push that {}",
            "push temp {}",
            "push pointer 0",
            "push pointer 1",
            "push static {}",
            "pop local {}",
            "pop argument {}",
            "pop this {}",
            "pop that {}",
            "pop temp {}",
            "pop pointer 0",
            "pop pointer 1",
            "pop static {}");

    private static final String PUSH_COMMAND = "push";
    private static final String POP_COMMAND = "pop";
    private static final String PRIMARY_MODULE_NAME = "Main";
    private static final String SECONDARY_MODULE_NAME = "Helper";
    private static final String STATIC_PADDING_SYMBOL = "Validation.padding";
    private static final MemoryTestLayout LOWER_MEMORY_LAYOUT = new MemoryTestLayout(256, 1000, 1200, 3000, 4000);
    private static final MemoryTestLayout HIGHER_MEMORY_LAYOUT = new MemoryTestLayout(400, 1800, 2200, 7000, 8000);
    private static final List<MemoryTestLayout> TEST_MEMORY_LAYOUTS =
            List.of(LOWER_MEMORY_LAYOUT, HIGHER_MEMORY_LAYOUT);

    @NonNull
    private final MappingRamPreparationService mappingRamPreparationService;

    /** Creates one-command programs for a validated push or pop pattern, using several indices and class names. */
    public List<VmModule> createTestModules(String vmPatternKey) {
        // Read the validated command and select its concrete indices.
        String[] vmPatternTokens = vmPatternKey.split(" ");
        boolean isPush = vmPatternTokens[0].equals(PUSH_COMMAND);
        String segmentName = vmPatternTokens[1].toUpperCase(Locale.ROOT);
        VmSegment memorySegment = VmSegment.valueOf(segmentName);
        List<Integer> segmentIndices = switch (memorySegment) {
            case CONSTANT -> List.of(0, 7, 32767);
            case POINTER -> {
                int pointerIndex = Integer.parseInt(vmPatternTokens[2]);
                yield List.of(pointerIndex);
            }
            case TEMP -> List.of(0, 3, 7);
            case STATIC -> List.of(0, 3);
            default -> List.of(0, 2, 7);
        };

        // Test each index in the primary module.
        List<VmModule> collectedTestModules = new ArrayList<>();
        for (int segmentIndex : segmentIndices) {
            VmModule testModule = createTestModule(PRIMARY_MODULE_NAME, isPush, memorySegment, segmentIndex);
            collectedTestModules.add(testModule);
        }

        // Static variables must also distinguish modules using the same index.
        if (memorySegment == VmSegment.STATIC) {
            VmModule secondModule = createTestModule(SECONDARY_MODULE_NAME, isPush, memorySegment, 0);
            collectedTestModules.add(secondModule);
        }
        List<VmModule> testModules = List.copyOf(collectedTestModules);
        return testModules;
    }

    /** Places one push or pop command in the named module, which also determines its static variable names. */
    private VmModule createTestModule(String moduleName, boolean isPush, VmSegment memorySegment, int segmentIndex) {
        VmInstruction testInstruction = isPush
                ? new VmInstruction.Push(memorySegment, segmentIndex)
                : new VmInstruction.Pop(memorySegment, segmentIndex);
        List<VmInstruction> testInstructions = List.of(testInstruction);
        VmModule testModule = new VmModule(moduleName, testInstructions);
        return testModule;
    }

    /** Lists the static RAM symbols reserved before a test program's entry address. */
    public List<String> staticFixtureSymbols(VmModule testModule) {
        VmInstruction testInstruction = testModule.instructions().getFirst();
        String moduleName = testModule.moduleName();
        List<String> staticSymbols = switch (testInstruction) {
            case VmInstruction.Push push
            when push.segment() == VmSegment.STATIC -> createStaticFixtureSymbols(moduleName, push.index());
            case VmInstruction.Pop pop
            when pop.segment() == VmSegment.STATIC -> createStaticFixtureSymbols(moduleName, pop.index());
            default -> List.of();
        };
        return staticSymbols;
    }

    /** Reserves distinct class and index cells in a shared order so static targets have different RAM addresses. */
    private List<String> createStaticFixtureSymbols(String moduleName, int segmentIndex) {
        Set<String> moduleNames = new LinkedHashSet<>(List.of(PRIMARY_MODULE_NAME, SECONDARY_MODULE_NAME, moduleName));
        Set<Integer> staticIndices = new LinkedHashSet<>(List.of(0, 1, 3, segmentIndex));
        List<String> collectedStaticSymbols = new ArrayList<>();
        collectedStaticSymbols.add(STATIC_PADDING_SYMBOL);
        for (String fixtureModuleName : moduleNames) {
            for (int staticIndex : staticIndices) {
                String staticSymbol = fixtureModuleName + "." + staticIndex;
                collectedStaticSymbols.add(staticSymbol);
            }
        }
        List<String> staticSymbols = List.copyOf(collectedStaticSymbols);
        return staticSymbols;
    }

    /** Creates RAM cases for each operand and layout, using assembler-assigned addresses for static variables. */
    public List<MappingTestCase> createTestCases(VmModule testModule, Map<String, Integer> staticVariableAddresses) {
        // Select the values read by push or removed by pop.
        VmInstruction testInstruction = testModule.instructions().getFirst();
        List<Integer> operandValues = switch (testInstruction) {
            case VmInstruction.Push push -> selectOperandValues(push.segment(), push.index());
            case VmInstruction.Pop pop -> selectOperandValues(pop.segment(), pop.index());
            default -> throw new IllegalArgumentException("Memory cases require a push or pop instruction");
        };

        // Test every operand with both stack positions and segment layouts.
        List<MappingTestCase> collectedTestCases = new ArrayList<>();
        for (int operandValue : operandValues) {
            for (MemoryTestLayout memoryLayout : TEST_MEMORY_LAYOUTS) {
                MappingTestCase testCase =
                        createMemoryCase(testModule, operandValue, memoryLayout, staticVariableAddresses);
                collectedTestCases.add(testCase);
            }
        }
        List<MappingTestCase> testCases = List.copyOf(collectedTestCases);
        return testCases;
    }

    /** Selects constant operands, pointer addresses or signed words according to the memory segment. */
    private List<Integer> selectOperandValues(VmSegment memorySegment, int segmentIndex) {
        List<Integer> operandValues = switch (memorySegment) {
            case CONSTANT -> List.of(segmentIndex);
            case POINTER -> segmentIndex == 0 ? List.of(3000, 7000) : List.of(4000, 8000);
            default -> List.of(123, -7, 0, -32768, 32767);
        };
        return operandValues;
    }

    /** Selects the RAM preparation for the module's typed push or pop instruction. */
    private MappingTestCase createMemoryCase(
            VmModule testModule,
            int operandValue,
            MemoryTestLayout memoryLayout,
            Map<String, Integer> staticVariableAddresses) {
        String moduleName = testModule.moduleName();
        VmInstruction testInstruction = testModule.instructions().getFirst();
        MappingTestCase testCase = switch (testInstruction) {
            case VmInstruction.Push push ->
                createPushCase(moduleName, push, operandValue, memoryLayout, staticVariableAddresses);
            case VmInstruction.Pop pop ->
                createPopCase(moduleName, pop, operandValue, memoryLayout, staticVariableAddresses);
            default -> throw new IllegalArgumentException("Memory cases require a push or pop instruction");
        };
        return testCase;
    }

    /** Prepares a push input and expects one new stack value while preserving the source and unrelated RAM. */
    private MappingTestCase createPushCase(
            String moduleName,
            VmInstruction.Push push,
            int operandValue,
            MemoryTestLayout memoryLayout,
            Map<String, Integer> staticVariableAddresses) {
        // Prepare RAM.
        int initialStackPointer = memoryLayout.stackPointer();
        Map<Integer, Integer> initialRamValues =
                prepareMemoryRam(memoryLayout, push.segment(), push.index(), moduleName, staticVariableAddresses);

        // Prepare the input value. Constants have no source RAM cell.
        if (push.segment() != VmSegment.CONSTANT) {
            int sourceAddress = resolveSegmentAddress(
                    push.segment(), push.index(), moduleName, staticVariableAddresses, initialRamValues);
            initialRamValues.put(sourceAddress, operandValue);
        }

        // Define expected RAM.
        Map<Integer, Integer> expectedRamValues =
                mappingRamPreparationService.createPreservedRamExpectations(initialRamValues);
        expectedRamValues.put(STACK_POINTER_ADDRESS, initialStackPointer + 1);
        expectedRamValues.put(initialStackPointer, operandValue);

        // Build the test case.
        String segmentName = push.segment().name().toLowerCase(Locale.ROOT);
        String caseName = moduleName + "-" + PUSH_COMMAND + "-" + segmentName + "-" + push.index() + "-value-"
                + operandValue + "-sp-" + initialStackPointer;
        MappingTestCase testCase = new MappingTestCase(caseName, initialRamValues, expectedRamValues);
        return testCase;
    }

    /** Prepares a pop input and expects its value at the destination with one fewer stack element. */
    private MappingTestCase createPopCase(
            String moduleName,
            VmInstruction.Pop pop,
            int operandValue,
            MemoryTestLayout memoryLayout,
            Map<String, Integer> staticVariableAddresses) {
        // Prepare RAM.
        int initialStackPointer = memoryLayout.stackPointer();
        int topStackAddress = initialStackPointer - 1;
        Map<Integer, Integer> initialRamValues =
                prepareMemoryRam(memoryLayout, pop.segment(), pop.index(), moduleName, staticVariableAddresses);
        int destinationAddress = resolveSegmentAddress(
                pop.segment(), pop.index(), moduleName, staticVariableAddresses, initialRamValues);

        // Prepare the input value and a distinct destination so a missing write fails.
        initialRamValues.put(topStackAddress, operandValue);
        if (initialRamValues.get(destinationAddress) == operandValue) {
            int initialDestinationValue = operandValue == 0 ? 1 : 0;
            initialRamValues.put(destinationAddress, initialDestinationValue);
        }

        // Define expected RAM. The discarded stack cell has no required final value.
        Map<Integer, Integer> expectedRamValues =
                mappingRamPreparationService.createPreservedRamExpectations(initialRamValues);
        expectedRamValues.put(STACK_POINTER_ADDRESS, topStackAddress);
        expectedRamValues.put(destinationAddress, operandValue);
        expectedRamValues.remove(topStackAddress);

        // Build the test case.
        String segmentName = pop.segment().name().toLowerCase(Locale.ROOT);
        String caseName = moduleName + "-" + POP_COMMAND + "-" + segmentName + "-" + pop.index() + "-value-"
                + operandValue + "-sp-" + initialStackPointer;
        MappingTestCase testCase = new MappingTestCase(caseName, initialRamValues, expectedRamValues);
        return testCase;
    }

    /** Prepares registers, stack and segment control cells to expose reads or writes at the wrong address. */
    private Map<Integer, Integer> prepareMemoryRam(
            MemoryTestLayout memoryLayout,
            VmSegment memorySegment,
            int segmentIndex,
            String moduleName,
            Map<String, Integer> staticVariableAddresses) {
        // Prepare the common registers and stack.
        Map<Integer, Integer> initialRamValues = mappingRamPreparationService.createInitialRamValues(memoryLayout);

        // Prepare each segment's base and neighboring cells. Constants use offset zero for these control cells.
        int controlCellIndex = memorySegment == VmSegment.CONSTANT ? 0 : segmentIndex;
        for (int pointerAddress = LOCAL_POINTER_ADDRESS; pointerAddress <= THAT_POINTER_ADDRESS; pointerAddress++) {
            int segmentBaseAddress = initialRamValues.get(pointerAddress);
            int selectedCellAddress = segmentBaseAddress + controlCellIndex;
            initialRamValues.put(segmentBaseAddress, 200 + pointerAddress);
            initialRamValues.put(selectedCellAddress - 1, 300 + pointerAddress);
            initialRamValues.put(selectedCellAddress, 400 + pointerAddress);
            initialRamValues.put(selectedCellAddress + 1, 500 + pointerAddress);
        }

        // Prepare static control cells at their assembler-assigned addresses.
        if (memorySegment == VmSegment.STATIC) {
            List<String> staticSymbols = createStaticFixtureSymbols(moduleName, segmentIndex);
            for (int symbolIndex = 0; symbolIndex < staticSymbols.size(); symbolIndex++) {
                String staticSymbol = staticSymbols.get(symbolIndex);
                int staticAddress = staticVariableAddresses.get(staticSymbol);
                initialRamValues.put(staticAddress, 600 + symbolIndex);
            }
        }
        return initialRamValues;
    }

    /** Finds the source or destination RAM cell using VM rules, independently of the submitted mapping. */
    private int resolveSegmentAddress(
            VmSegment memorySegment,
            int segmentIndex,
            String moduleName,
            Map<String, Integer> staticVariableAddresses,
            Map<Integer, Integer> initialRamValues) {
        int segmentAddress = switch (memorySegment) {
            case LOCAL -> initialRamValues.get(LOCAL_POINTER_ADDRESS) + segmentIndex;
            case ARGUMENT -> initialRamValues.get(ARGUMENT_POINTER_ADDRESS) + segmentIndex;
            case THIS -> initialRamValues.get(THIS_POINTER_ADDRESS) + segmentIndex;
            case THAT -> initialRamValues.get(THAT_POINTER_ADDRESS) + segmentIndex;
            case TEMP -> TEMP_BASE_ADDRESS + segmentIndex;
            case POINTER -> THIS_POINTER_ADDRESS + segmentIndex;
            case STATIC -> {
                String staticSymbol = moduleName + "." + segmentIndex;
                yield staticVariableAddresses.get(staticSymbol);
            }
            case CONSTANT -> throw new IllegalArgumentException("Constants have no RAM address");
        };
        return segmentAddress;
    }
}
