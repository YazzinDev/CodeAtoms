package dev.yazzin.backend.domain.model.nand2tetris.vm;

/** VM memory segments, including the read-only constant pseudo-segment. */
public enum VmSegment {
    CONSTANT,
    ARGUMENT,
    LOCAL,
    STATIC,
    THIS,
    THAT,
    POINTER,
    TEMP
}
