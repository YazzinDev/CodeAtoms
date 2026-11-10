package dev.yazzin.backend.nand2tetris.domain.model.hack;

import java.util.List;
import lombok.NonNull;

/** One shared assembly document and its instructions in assembly order. */
public record RenderedHackProgram(
        @NonNull List<HackInstruction> instructions,
        @NonNull String text,
        boolean bootstrapIncluded) {
    /** Records whether this assembly includes a complete program start. */
    public RenderedHackProgram {
        instructions = List.copyOf(instructions);
    }
}
