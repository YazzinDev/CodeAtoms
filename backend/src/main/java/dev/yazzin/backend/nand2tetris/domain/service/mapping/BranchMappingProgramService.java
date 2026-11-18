package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import java.util.ArrayList;
import java.util.List;

/** Surrounds one branch mapping with fixed Hack code that records the path taken by the CPU. */
public final class BranchMappingProgramService {
    private static final String BACKWARD_MODULE = "MappingBackward";
    private static final String MAPPING_ENTRY_SUFFIX = ".mapping";
    private static final String EXIT_SUFFIX = ".exit";
    private static final int PATH_RESULT_ADDRESS = 16;
    private static final int FALLTHROUGH_RESULT = 1;
    private static final int TARGET_RESULT = 2;
    private static final int LABEL_VISIT_COUNT = 2;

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
        // Count visits after the mapping and stop after the fallthrough and jump both reach this point.
        List<HackInstruction> instructions = new ArrayList<>(mappingInstructions);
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
}
