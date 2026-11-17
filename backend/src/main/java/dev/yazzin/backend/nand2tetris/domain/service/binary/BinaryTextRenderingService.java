package dev.yazzin.backend.nand2tetris.domain.service.binary;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryEncodingResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.List;
import java.util.Map;

/** Writes one 16-bit word per line in the standard .hack format. */
public final class BinaryTextRenderingService {
    /** Reports inclusive ranges without newlines for the exact emitted instruction objects. */
    public RenderedBinaryProgram render(BinaryEncodingResult.Success encoding, CompilationObserver observer) {
        List<BinaryInstruction> instructions = encoding.instructions();
        StringBuilder text = new StringBuilder();
        for (BinaryInstruction instruction : instructions) {
            int start = text.length();
            String bits = Integer.toBinaryString(instruction.value());
            text.append("0".repeat(16 - bits.length())).append(bits);
            SourceSpan span = new SourceSpan(start, text.length() - 1);
            observer.binaryInstructionRendered(instruction, span);
            text.append('\n');
        }
        // The final separator has no following instruction and would create an empty line.
        if (!text.isEmpty()) {
            text.setLength(text.length() - 1);
        }
        String binaryText = text.toString();
        Map<String, Integer> variableAddresses = encoding.variableAddresses();
        Map<String, Integer> labelAddresses = encoding.labelAddresses();
        RenderedBinaryProgram renderedBinaryProgram =
                new RenderedBinaryProgram(instructions, binaryText, variableAddresses, labelAddresses);
        observer.binaryProgramRendered(renderedBinaryProgram);
        return renderedBinaryProgram;
    }
}
