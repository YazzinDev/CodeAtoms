package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import java.util.List;

/** Supplies the fixed instructions that connect and identify execution paths in mapping test programs. */
final class MappingControlFlowService {
    static final int PATH_RESULT_ADDRESS = 16;

    private MappingControlFlowService() {}

    /** Writes the reached path into a separate RAM cell without changing the VM stack. */
    static void appendPathResult(List<HackInstruction> instructions, int pathResult) {
        String resultValue = Integer.toString(pathResult);
        String resultAddress = Integer.toString(PATH_RESULT_ADDRESS);
        HackInstruction resultConstant = new HackInstruction.Address(resultValue);
        HackInstruction loadResult = new HackInstruction.Compute("D", "A", "");
        HackInstruction resultReference = new HackInstruction.Address(resultAddress);
        HackInstruction storeResult = new HackInstruction.Compute("M", "D", "");
        instructions.addAll(List.of(resultConstant, loadResult, resultReference, storeResult));
    }

    /** Connects fixed test blocks without depending on another submitted VM mapping. */
    static void appendJump(List<HackInstruction> instructions, String targetLabel) {
        HackInstruction targetReference = new HackInstruction.Address(targetLabel);
        HackInstruction unconditionalJump = new HackInstruction.Compute("", "0", "JMP");
        instructions.addAll(List.of(targetReference, unconditionalJump));
    }
}
