package dev.yazzin.backend.nand2tetris.domain.model.binary;

import java.util.List;
import lombok.NonNull;

/** Machine words in ROM order and their shared .hack text. */
public record RenderedBinaryProgram(
        @NonNull List<BinaryInstruction> instructions,
        @NonNull String text) {
    /** Retains instruction objects while protecting the program from later list changes. */
    public RenderedBinaryProgram {
        instructions = List.copyOf(instructions);
    }
}
