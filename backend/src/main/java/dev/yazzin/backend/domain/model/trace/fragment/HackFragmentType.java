package dev.yazzin.backend.domain.model.trace.fragment;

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
