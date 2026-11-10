package dev.yazzin.backend.nand2tetris.domain.model.binary;

/** One unsigned 16-bit machine instruction. Equal values may occur at different ROM addresses. */
public record BinaryInstruction(int value) {
    /** Keeps every emitted instruction inside one Hack machine word. */
    public BinaryInstruction {
        if (value < 0 || value > 65535) {
            throw new IllegalArgumentException("Binary instruction must fit in 16 bits");
        }
    }
}
