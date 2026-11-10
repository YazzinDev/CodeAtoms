package dev.yazzin.backend.nand2tetris.domain.model.fragment;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;

/** Fragment types for the Hack representation. */
public enum HackFragmentType implements FragmentType {
    HACK_INSTRUCTION_BLOCK,
    A_INSTRUCTION,
    C_INSTRUCTION,
    LABEL,
    HACK_DEST,
    HACK_COMP,
    HACK_JUMP,
    HACK_ADDRESS_VALUE
}
