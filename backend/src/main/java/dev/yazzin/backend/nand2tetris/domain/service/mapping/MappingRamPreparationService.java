package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout.*;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout;
import java.util.LinkedHashMap;
import java.util.Map;

/** Provides starting RAM values and the values that mapping tests expect after running a command. */
public final class MappingRamPreparationService {
    /** Sets starting values in RAM so tests can check which cells a mapping changes. */
    public Map<Integer, Integer> createInitialRamValues(MemoryTestLayout memoryLayout) {
        // Prepare the stack pointer and segment bases.
        Map<Integer, Integer> initialRamValues = new LinkedHashMap<>();
        int initialStackPointer = memoryLayout.stackPointer();
        initialRamValues.put(STACK_POINTER_ADDRESS, initialStackPointer);
        initialRamValues.put(LOCAL_POINTER_ADDRESS, memoryLayout.localBaseAddress());
        initialRamValues.put(ARGUMENT_POINTER_ADDRESS, memoryLayout.argumentBaseAddress());
        initialRamValues.put(THIS_POINTER_ADDRESS, memoryLayout.thisBaseAddress());
        initialRamValues.put(THAT_POINTER_ADDRESS, memoryLayout.thatBaseAddress());

        // Give temp and scratch registers distinct starting values.
        for (int registerAddress = TEMP_BASE_ADDRESS; registerAddress <= LAST_SCRATCH_ADDRESS; registerAddress++) {
            initialRamValues.put(registerAddress, 100 + registerAddress);
        }

        // Prepare stack operands and surrounding cells to detect writes outside the command's stack effect.
        initialRamValues.put(initialStackPointer - 4, 77);
        initialRamValues.put(initialStackPointer - 3, 99);
        initialRamValues.put(initialStackPointer - 2, 88);
        initialRamValues.put(initialStackPointer - 1, 66);
        initialRamValues.put(initialStackPointer, 55);
        initialRamValues.put(initialStackPointer + 1, 44);
        return initialRamValues;
    }

    /** Copies the starting values as the expected result, except for RAM[13] through RAM[15]. */
    public Map<Integer, Integer> createPreservedRamExpectations(Map<Integer, Integer> initialRamValues) {
        // Start by expecting every value to stay the same. Each test then changes the entries
        // where its command should write a different value.
        Map<Integer, Integer> expectedRamValues = new LinkedHashMap<>(initialRamValues);

        // A mapping may use R13 to R15 to store values while it runs, so these cells may change.
        // Their final values appear in the results but do not decide whether the test passes.
        for (int scratchAddress = FIRST_SCRATCH_ADDRESS; scratchAddress <= LAST_SCRATCH_ADDRESS; scratchAddress++) {
            expectedRamValues.remove(scratchAddress);
        }
        return expectedRamValues;
    }
}
