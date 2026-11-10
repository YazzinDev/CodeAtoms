package dev.yazzin.backend.nand2tetris.domain.model.vm;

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
