package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout.STACK_POINTER_ADDRESS;

import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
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

/** Builds branch test programs and RAM expectations for isolated label, goto and if-goto validation. */
@RequiredArgsConstructor
public final class BranchMappingTestCaseService {
    public static final Set<String> SUPPORTED_PATTERNS = Set.of("label {}", "goto {}", "if-goto {}");

    private static final String FORWARD_MODULE = "MappingForward";
    private static final String BACKWARD_MODULE = "MappingBackward";
    private static final String FORWARD_TARGET = "Main.loop";
    private static final String BACKWARD_TARGET = "Helper.done";
    private static final String MAPPING_ENTRY_SUFFIX = ".mapping";
    private static final String EXIT_SUFFIX = ".exit";

    private static final int PATH_RESULT_ADDRESS = 16;
    private static final int FALLTHROUGH_RESULT = 1;
    private static final int TARGET_RESULT = 2;
    private static final int LABEL_VISIT_COUNT = 2;
    private static final int LABEL_ENTRY_PROGRAM_COUNTER = 17;

    private static final int PRESERVED_STACK_TOP = 66;
    private static final List<Integer> CONDITION_VALUES = List.of(0, 1, -1, 32767, -32768);
    private static final List<MemoryTestLayout> MEMORY_LAYOUTS = List.of(
            new MemoryTestLayout(256, 1000, 1200, 3000, 4000), new MemoryTestLayout(400, 1800, 2200, 7000, 8000));

    @NonNull
    private final MappingRamPreparationService mappingRamPreparationService;

    /** Uses two target names, with jump targets before and after the submitted mapping. */
    public List<VmModule> createTestModules(String patternKey) {
        VmModule forwardModule = createTestModule(patternKey, FORWARD_MODULE, FORWARD_TARGET);
        VmModule backwardModule = createTestModule(patternKey, BACKWARD_MODULE, BACKWARD_TARGET);

        List<VmModule> testModules = List.of(forwardModule, backwardModule);
        return testModules;
    }

    /** Places the tested instruction first and declares the surrounding labels for compiler symbol checks. */
    private VmModule createTestModule(String patternKey, String moduleName, String targetLabel) {
        // Select the command that the submitted mapping must translate.
        VmInstruction testInstruction = switch (patternKey) {
            case "label {}" -> new VmInstruction.Label(targetLabel);
            case "goto {}" -> new VmInstruction.Goto(targetLabel);
            case "if-goto {}" -> new VmInstruction.IfGoto(targetLabel);
            default -> throw new IllegalArgumentException("Unsupported branch pattern: " + patternKey);
        };

        // Declare the jump target unless the tested command already declares that label.
        List<VmInstruction> instructions = new ArrayList<>();
        instructions.add(testInstruction); // Tested instruction is always added at first
        if (!(testInstruction instanceof VmInstruction.Label)) {
            VmInstruction targetDeclaration = new VmInstruction.Label(targetLabel);
            instructions.add(targetDeclaration);
        }

        // Reserve the fixed test code's entry and exit labels in the same module.
        String mappingEntryLabel = moduleName + MAPPING_ENTRY_SUFFIX;
        String exitLabel = moduleName + EXIT_SUFFIX;
        VmInstruction mappingEntryDeclaration = new VmInstruction.Label(mappingEntryLabel);
        VmInstruction exitDeclaration = new VmInstruction.Label(exitLabel);
        instructions.add(mappingEntryDeclaration);
        instructions.add(exitDeclaration);

        VmModule testModule = new VmModule(moduleName, instructions);
        return testModule;
    }

    /** Surrounds the submitted mapping with fixed code that records which path the CPU takes. */
    public List<HackInstruction> createExecutionInstructions(
            VmModule testModule, List<HackInstruction> mappingInstructions) {
        VmInstruction testInstruction = testModule.instructions().getFirst();
        String exitLabel = testModule.moduleName() + EXIT_SUFFIX;

        // Labels need two visits. Jump commands need separate target and fallthrough paths.
        List<HackInstruction> executionInstructions = switch (testInstruction) {
            case VmInstruction.Label label -> createLabelInstructions(label.name(), exitLabel, mappingInstructions);
            case VmInstruction.Goto jump ->
                createJumpInstructions(testModule, jump.label(), exitLabel, mappingInstructions);
            case VmInstruction.IfGoto jump ->
                createJumpInstructions(testModule, jump.label(), exitLabel, mappingInstructions);
            default -> throw new IllegalArgumentException("Expected a branch instruction");
        };
        return executionInstructions;
    }

    /** Runs the label mapping by fallthrough, then jumps to its declared position for a second visit. */
    private List<HackInstruction> createLabelInstructions(
            String targetLabel, String exitLabel, List<HackInstruction> mappingInstructions) {
        // Reserve the target before any other variable and skip these references during execution.
        // An undefined target resolves to address 16, below the CPU's entry at ROM address 17.
        List<HackInstruction> instructions = new ArrayList<>();
        HackInstruction targetReference = new HackInstruction.Address(targetLabel);
        instructions.add(targetReference);
        for (int address = 1; address < LABEL_ENTRY_PROGRAM_COUNTER; address++) {
            HackInstruction paddingInstruction = new HackInstruction.Address("0");
            instructions.add(paddingInstruction);
        }

        // Count visits after the mapping and stop after the fallthrough and jump both reach this point.
        instructions.addAll(mappingInstructions);
        String resultAddress = Integer.toString(PATH_RESULT_ADDRESS);
        String expectedVisitCount = Integer.toString(LABEL_VISIT_COUNT);
        HackInstruction resultReference = new HackInstruction.Address(resultAddress);
        HackInstruction countVisit = new HackInstruction.Compute("MD", "M+1", "");
        HackInstruction visitCountReference = new HackInstruction.Address(expectedVisitCount);
        HackInstruction compareVisitCount = new HackInstruction.Compute("D", "D-A", "");
        HackInstruction exitReference = new HackInstruction.Address(exitLabel);
        HackInstruction exitAfterTwoVisits = new HackInstruction.Compute("", "D", "JEQ");
        instructions.addAll(List.of(
                resultReference,
                countVisit,
                visitCountReference,
                compareVisitCount,
                exitReference,
                exitAfterTwoVisits));

        // Return to the declared label for the second visit. The visit check then jumps to the exit.
        appendJump(instructions, targetLabel);

        HackInstruction exitDeclaration = new HackInstruction.Label(exitLabel);
        instructions.add(exitDeclaration);
        return instructions;
    }

    /** Gives taken and untaken jumps different RAM results, with the target before or after the mapping. */
    private List<HackInstruction> createJumpInstructions(
            VmModule testModule, String targetLabel, String exitLabel, List<HackInstruction> mappingInstructions) {
        List<HackInstruction> instructions = new ArrayList<>();
        boolean backwardJump = testModule.moduleName().equals(BACKWARD_MODULE);
        String mappingEntryLabel = testModule.moduleName() + MAPPING_ENTRY_SUFFIX;
        HackInstruction targetDeclaration = new HackInstruction.Label(targetLabel);

        // Start at the mapping while keeping a backward target inside the executable range.
        if (backwardJump) {
            appendJump(instructions, mappingEntryLabel);
            instructions.add(targetDeclaration);
            appendPathResult(instructions, TARGET_RESULT);
            appendJump(instructions, exitLabel);
        }

        // Record fallthrough when the submitted mapping does not jump.
        HackInstruction mappingEntryDeclaration = new HackInstruction.Label(mappingEntryLabel);
        instructions.add(mappingEntryDeclaration);
        instructions.addAll(mappingInstructions);

        appendPathResult(instructions, FALLTHROUGH_RESULT);
        appendJump(instructions, exitLabel);

        // Record the forward target separately from the fallthrough path.
        if (!backwardJump) {
            instructions.add(targetDeclaration);
            appendPathResult(instructions, TARGET_RESULT);
        }

        // Both paths finish here, immediately before the caller's stopping instruction.
        HackInstruction exitDeclaration = new HackInstruction.Label(exitLabel);
        instructions.add(exitDeclaration);
        return instructions;
    }

    /** Writes the reached path into a separate RAM cell without changing the VM stack. */
    private void appendPathResult(List<HackInstruction> instructions, int pathResult) {
        String resultValue = Integer.toString(pathResult);
        String resultAddress = Integer.toString(PATH_RESULT_ADDRESS);

        HackInstruction resultConstant = new HackInstruction.Address(resultValue);
        HackInstruction loadResult = new HackInstruction.Compute("D", "A", "");
        HackInstruction resultReference = new HackInstruction.Address(resultAddress);
        HackInstruction storeResult = new HackInstruction.Compute("M", "D", "");

        instructions.addAll(List.of(resultConstant, loadResult, resultReference, storeResult));
    }

    /** Connects fixed test blocks without depending on another submitted VM mapping. */
    private void appendJump(List<HackInstruction> instructions, String targetLabel) {
        HackInstruction targetReference = new HackInstruction.Address(targetLabel);
        HackInstruction unconditionalJump = new HackInstruction.Compute("", "0", "JMP");
        instructions.addAll(List.of(targetReference, unconditionalJump));
    }

    /** Skips label allocation references while jump tests enter at their first instruction. */
    public int entryProgramCounter(VmModule testModule) {
        VmInstruction testInstruction = testModule.instructions().getFirst();
        int entryProgramCounter = testInstruction instanceof VmInstruction.Label ? LABEL_ENTRY_PROGRAM_COUNTER : 0;
        return entryProgramCounter;
    }

    /** Combines each branch condition with two explicit stack and segment layouts. */
    public List<MappingTestCase> createTestCases(VmModule testModule) {
        // Vary the consumed value for if-goto. Label and goto keep the prepared stack top.
        VmInstruction testInstruction = testModule.instructions().getFirst();
        List<Integer> conditionValues =
                testInstruction instanceof VmInstruction.IfGoto ? CONDITION_VALUES : List.of(PRESERVED_STACK_TOP);

        // Run every selected value at both stack positions and segment layouts.
        List<MappingTestCase> testCases = new ArrayList<>();
        for (int conditionValue : conditionValues) {
            for (MemoryTestLayout memoryLayout : MEMORY_LAYOUTS) {
                MappingTestCase testCase = createBranchCase(testModule, conditionValue, memoryLayout);
                testCases.add(testCase);
            }
        }

        List<MappingTestCase> testCaseSnapshot = List.copyOf(testCases);
        return testCaseSnapshot;
    }

    /** Defines the expected path and stack effect while preserving the other prepared VM cells. */
    private MappingTestCase createBranchCase(VmModule testModule, int conditionValue, MemoryTestLayout memoryLayout) {
        // Prepare the stack operand and a separate result cell for the fixed test code.
        int stackPointer = memoryLayout.stackPointer();
        int conditionAddress = stackPointer - 1;
        Map<Integer, Integer> initialRamValues = mappingRamPreparationService.createInitialRamValues(memoryLayout);
        initialRamValues.put(conditionAddress, conditionValue);
        initialRamValues.put(PATH_RESULT_ADDRESS, 0);

        // Preserve the prepared VM cells and expect a reached target or two label visits.
        Map<Integer, Integer> expectedRamValues =
                mappingRamPreparationService.createPreservedRamExpectations(initialRamValues);
        VmInstruction testInstruction = testModule.instructions().getFirst();
        int expectedPathResult = testInstruction instanceof VmInstruction.Label ? LABEL_VISIT_COUNT : TARGET_RESULT;

        // If-goto consumes one value on either path. Only zero selects the fallthrough path.
        // The consumed stack cell may contain any final value.
        if (testInstruction instanceof VmInstruction.IfGoto) {
            expectedRamValues.put(STACK_POINTER_ADDRESS, conditionAddress);
            expectedRamValues.remove(conditionAddress);
            expectedPathResult = conditionValue == 0 ? FALLTHROUGH_RESULT : TARGET_RESULT;
        }

        expectedRamValues.put(PATH_RESULT_ADDRESS, expectedPathResult);

        // Include the program, operand and stack position in the response's case name.
        String instructionDescription = switch (testInstruction) {
            case VmInstruction.Label label -> "label " + label.name() + " fallthrough and jump";
            case VmInstruction.Goto jump -> "goto " + jump.label();
            case VmInstruction.IfGoto jump -> "if-goto " + jump.label();
            default -> throw new IllegalArgumentException("Expected a branch instruction");
        };
        String caseName = testModule.moduleName() + " " + instructionDescription + " stack=" + stackPointer + " top="
                + conditionValue;

        MappingTestCase testCase = new MappingTestCase(caseName, initialRamValues, expectedRamValues);
        return testCase;
    }
}
