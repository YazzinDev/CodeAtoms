package dev.yazzin.backend.nand2tetris.domain.model.binary;

import java.util.List;
import java.util.Map;
import lombok.NonNull;

/** Machine words in ROM order, their .hack text and the RAM addresses allocated during assembly. */
public record RenderedBinaryProgram(
        @NonNull List<BinaryInstruction> instructions,
        @NonNull String text,
        @NonNull Map<String, Integer> variableAddresses) {
    /** Retains instruction objects while protecting the program and its symbol addresses from later changes. */
    public RenderedBinaryProgram {
        instructions = List.copyOf(instructions);
        variableAddresses = Map.copyOf(variableAddresses);
    }
}
