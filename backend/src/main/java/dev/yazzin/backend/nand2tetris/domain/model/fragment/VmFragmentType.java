package dev.yazzin.backend.nand2tetris.domain.model.fragment;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentType;

/** Fragment types for the Vm representation. */
public enum VmFragmentType implements FragmentType {
    VM_INSTRUCTION_BLOCK,
    VM_INSTRUCTION,
    ARITHMETIC_INSTRUCTION,
    MEMORY_ACCESS_INSTRUCTION,
    BRANCH_INSTRUCTION,
    FUNCTION_CALL_INSTRUCTION,
    RETURN_INSTRUCTION
}
