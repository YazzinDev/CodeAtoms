package dev.yazzin.backend.nand2tetris.domain.model.mapping;

/** Stores one RAM cell's values and comparison result. Expected value and result are null for unchecked cells. */
public record RamValueCheck(int address, int initialValue, Integer expectedValue, int actualValue, Boolean passed) {}
