package dev.yazzin.backend.nand2tetris.domain.model.mapping;

/** Holds one RAM cell's initial and actual values, with an expected value when its result must be checked. */
public record RamValueCheck(int address, int initialValue, Integer expectedValue, int actualValue) {
    /** Compares the cell's values, or returns null when the test does not require a particular final value. */
    public Boolean passed() {
        if (expectedValue == null) {
            return null;
        }
        return actualValue == expectedValue;
    }
}
