package dev.yazzin.backend.nand2tetris.domain.model.mapping;

/** Defines the stack position and segment bases used to prepare one mapping test's RAM. */
public record MemoryTestLayout(
        int stackPointer, int localBaseAddress, int argumentBaseAddress, int thisBaseAddress, int thatBaseAddress) {
    public static final int STACK_POINTER_ADDRESS = 0;
    public static final int LOCAL_POINTER_ADDRESS = 1;
    public static final int ARGUMENT_POINTER_ADDRESS = 2;
    public static final int THIS_POINTER_ADDRESS = 3;
    public static final int THAT_POINTER_ADDRESS = 4;
    public static final int TEMP_BASE_ADDRESS = 5;
    public static final int FIRST_SCRATCH_ADDRESS = 13;
    public static final int LAST_SCRATCH_ADDRESS = 15;
}
