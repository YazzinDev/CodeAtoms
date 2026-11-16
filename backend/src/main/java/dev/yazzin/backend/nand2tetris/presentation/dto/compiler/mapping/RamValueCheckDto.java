package dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping;

/** Reports one RAM cell's values. Expected value and pass status are null for cells without an end-value check. */
public record RamValueCheckDto(int address, int initialValue, Integer expectedValue, int actualValue, Boolean passed) {}
