package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import java.util.Map;
import lombok.NonNull;

/** Defines starting RAM and expected RAM values for one named mapping test. */
public record MappingTestCase(
        @NonNull String name,
        @NonNull Map<Integer, Integer> initialRamValues,
        @NonNull Map<Integer, Integer> expectedRamValues) {
    /** Copies both RAM maps so later changes to the caller's maps cannot change the test. */
    public MappingTestCase {
        initialRamValues = Map.copyOf(initialRamValues);
        expectedRamValues = Map.copyOf(expectedRamValues);
        if (name.isBlank()
                || expectedRamValues.isEmpty()
                || !initialRamValues.keySet().containsAll(expectedRamValues.keySet())) {
            throw new IllegalArgumentException("A mapping case needs a name and initialized expected cells");
        }
        initialRamValues.forEach((address, value) -> validateRamCell(address, value));
        expectedRamValues.forEach((address, value) -> validateRamCell(address, value));
    }

    /** Restricts test data to RAM addresses 0-16383 and signed 16-bit values. */
    private static void validateRamCell(int address, int value) {
        if (address < 0 || address >= 16384 || value < Short.MIN_VALUE || value > Short.MAX_VALUE) {
            throw new IllegalArgumentException("Invalid mapping test RAM cell");
        }
    }
}
