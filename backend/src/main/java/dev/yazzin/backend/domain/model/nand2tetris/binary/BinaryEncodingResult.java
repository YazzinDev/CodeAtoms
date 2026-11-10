package dev.yazzin.backend.domain.model.nand2tetris.binary;

import java.util.List;
import lombok.NonNull;

/** Reports encoded Hack instructions or the Hack ROM limit. */
public sealed interface BinaryEncodingResult {
    record Success(@NonNull List<BinaryInstruction> instructions) implements BinaryEncodingResult {
        /** Keeps encoded instructions stable while the binary text is rendered. */
        public Success {
            instructions = List.copyOf(instructions);
        }
    }

    record RomLimitExceeded() implements BinaryEncodingResult {}
}
