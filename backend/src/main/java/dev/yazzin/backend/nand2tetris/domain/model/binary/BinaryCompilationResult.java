package dev.yazzin.backend.nand2tetris.domain.model.binary;

import lombok.NonNull;

/** Reports the rendered binary program or the Hack ROM limit. */
public sealed interface BinaryCompilationResult {
    record Success(@NonNull RenderedBinaryProgram binaryProgram) implements BinaryCompilationResult {}

    record RomLimitExceeded() implements BinaryCompilationResult {}
}
