package dev.yazzin.backend.domain.model.nand2tetris.fragment;

import dev.yazzin.backend.domain.model.shared.trace.fragment.FragmentType;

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
