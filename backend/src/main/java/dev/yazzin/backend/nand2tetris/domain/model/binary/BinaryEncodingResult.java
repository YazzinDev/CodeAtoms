package dev.yazzin.backend.nand2tetris.domain.model.binary;

import java.util.List;
import java.util.Map;
import lombok.NonNull;

/** Reports encoded Hack instructions or the Hack ROM limit. */
public sealed interface BinaryEncodingResult {
    record Success(
            @NonNull List<BinaryInstruction> instructions,
            @NonNull Map<String, Integer> variableAddresses) implements BinaryEncodingResult {
        /** Keeps encoded instructions and allocated RAM addresses stable while the binary text is rendered. */
        public Success {
            instructions = List.copyOf(instructions);
            variableAddresses = Map.copyOf(variableAddresses);
        }
    }

    record RomLimitExceeded() implements BinaryEncodingResult {}
}
