package dev.yazzin.backend.domain.model.nand2tetris.fragment;

import dev.yazzin.backend.domain.model.shared.trace.fragment.FragmentType;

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
