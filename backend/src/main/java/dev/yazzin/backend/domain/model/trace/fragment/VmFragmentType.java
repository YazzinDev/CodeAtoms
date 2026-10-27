package dev.yazzin.backend.domain.model.trace.fragment;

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
