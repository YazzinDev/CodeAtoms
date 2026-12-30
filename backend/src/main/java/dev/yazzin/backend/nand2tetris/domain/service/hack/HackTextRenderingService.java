package dev.yazzin.backend.nand2tetris.domain.service.hack;

import dev.yazzin.backend.nand2tetris.domain.model.hack.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.List;

/** Writes canonical Hack text and reports each instruction's character range. */
public final class HackTextRenderingService {
    /** Keeps instruction order and object identity so trace ranges describe the emitted instructions. */
    public RenderedHackProgram render(
            List<HackInstruction> instructions, boolean includeBootstrap, CompilationObserver observer) {
        StringBuilder text = new StringBuilder();
        for (HackInstruction instruction : instructions) {
            int start = text.length();
            text.append(renderInstruction(instruction));
            SourceSpan span = new SourceSpan(start, text.length() - 1);
            observer.hackInstructionRendered(instruction, span);
            text.append('\n');
        }
        // The final separator has no following instruction and would create an empty line.
        if (!text.isEmpty()) {
            text.setLength(text.length() - 1);
        }
        RenderedHackProgram program = new RenderedHackProgram(instructions, text.toString(), includeBootstrap);
        observer.hackProgramRendered(program);
        return program;
    }

    /** Omits absent destination and jump fields to produce valid assembly syntax. */
    private String renderInstruction(HackInstruction instruction) {
        return switch (instruction) {
            case HackInstruction.Address address -> "@" + address.value();
            case HackInstruction.Label label -> "(" + label.name() + ")";
            case HackInstruction.Compute compute ->
                (compute.destination().isEmpty() ? "" : compute.destination() + "=")
                        + compute.computation()
                        + (compute.jump().isEmpty() ? "" : ";" + compute.jump());
        };
    }
}
