package dev.yazzin.backend.nand2tetris.domain.service.binary;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.List;

/** Writes one 16-bit word per line in the standard .hack format. */
public final class BinaryTextRenderingService {
    /** Reports inclusive ranges without newlines for the exact emitted instruction objects. */
    public RenderedBinaryProgram render(List<BinaryInstruction> instructions, CompilationObserver observer) {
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
        if (!text.isEmpty()) text.setLength(text.length() - 1);
        RenderedBinaryProgram program = new RenderedBinaryProgram(instructions, text.toString());
        observer.binaryProgramRendered(program);
        return program;
    }
}
