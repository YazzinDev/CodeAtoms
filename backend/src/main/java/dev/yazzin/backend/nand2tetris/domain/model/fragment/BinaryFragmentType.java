package dev.yazzin.backend.nand2tetris.domain.model.fragment;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;

/** Fragment types for the Binary representation. */
public enum BinaryFragmentType implements FragmentType {
    BINARY_INSTRUCTION_BLOCK,
    BINARY_INSTRUCTION,
    BINARY_LINE_ADDRESS,
    BINARY_LABEL,
    BINARY_OPCODE,
    BINARY_COMP,
    BINARY_DEST,
    BINARY_JUMP,
    BINARY_ADDRESS_VALUE
}
