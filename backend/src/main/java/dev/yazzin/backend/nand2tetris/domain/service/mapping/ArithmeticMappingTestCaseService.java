package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Defines RAM inputs and expected results for arithmetic, bitwise and comparison VM mappings. */
public final class ArithmeticMappingTestCaseService {
    /** Covers signed addition and both overflow directions with independently specified results. */
    public List<MappingTestCase> createAdditionCases() {
        return List.of(
                createBinaryArithmeticCase("positive-operands", 258, 7, 3, 10),
                createBinaryArithmeticCase("negative-operand", 402, -7, 3, -4),
                createBinaryArithmeticCase("zero-operands", 258, 0, 0, 0),
                createBinaryArithmeticCase("positive-overflow", 402, 32767, 1, -32768),
                createBinaryArithmeticCase("negative-overflow", 258, -32768, -1, 32767));
    }

    /** Covers left-minus-right subtraction, equal operands and both signed overflow directions. */
    public List<MappingTestCase> createSubtractionCases() {
        return List.of(
                createBinaryArithmeticCase("positive-operands", 258, 7, 3, 4),
                createBinaryArithmeticCase("reversed-operands", 402, 3, 7, -4),
                createBinaryArithmeticCase("negative-operands", 258, -7, -3, -4),
                createBinaryArithmeticCase("equal-operands", 402, 7, 7, 0),
                createBinaryArithmeticCase("positive-overflow", 258, 32767, -1, -32768),
                createBinaryArithmeticCase("negative-overflow", 402, -32768, 1, 32767));
    }

    /** Checks bitwise intersection, including zero, all set bits and the sign bit. */
    public List<MappingTestCase> createBitwiseAndCases() {
        // Align the operands and expected result so each bit position can be compared.
        // spotless:off
        return List.of(
                createBinaryArithmeticCase(
                        "overlapping-bits", 258,
                        (short) 0b0000_0000_0000_0110,
                        (short) 0b0000_0000_0000_0011,
                        (short) 0b0000_0000_0000_0010),

                createBinaryArithmeticCase(
                        "all-bits-set", 402,
                        (short) 0b1111_1111_1111_1111,
                        (short) 0b0000_0000_0111_1011,
                        (short) 0b0000_0000_0111_1011),

                createBinaryArithmeticCase(
                        "zero-operand", 258,
                        (short) 0b0000_0000_0000_0000,
                        (short) 0b0000_0000_0111_1011,
                        (short) 0b0000_0000_0000_0000),

                createBinaryArithmeticCase(
                        "disjoint-sign-bit", 402,
                        (short) 0b1000_0000_0000_0000,
                        (short) 0b0111_1111_1111_1111,
                        (short) 0b0000_0000_0000_0000),

                createBinaryArithmeticCase(
                        "preserved-sign-bit", 258,
                        (short) 0b1000_0000_0000_0000,
                        (short) 0b1111_1111_1111_1111,
                        (short) 0b1000_0000_0000_0000));
        // spotless:on
    }

    /** Checks bitwise union, including zero, all set bits and complementary signed words. */
    public List<MappingTestCase> createBitwiseOrCases() {
        // Align the operands and expected result so each bit position can be compared.
        // spotless:off
        return List.of(
                createBinaryArithmeticCase(
                        "overlapping-bits", 258,
                        (short) 0b0000_0000_0000_0110,
                        (short) 0b0000_0000_0000_0011,
                        (short) 0b0000_0000_0000_0111),

                createBinaryArithmeticCase(
                        "zero-operand", 402,
                        (short) 0b0000_0000_0000_0000,
                        (short) 0b0000_0000_0111_1011,
                        (short) 0b0000_0000_0111_1011),

                createBinaryArithmeticCase(
                        "all-bits-set", 258,
                        (short) 0b1111_1111_1111_1111,
                        (short) 0b0000_0000_0111_1011,
                        (short) 0b1111_1111_1111_1111),

                createBinaryArithmeticCase(
                        "complementary-bits", 402,
                        (short) 0b1000_0000_0000_0000,
                        (short) 0b0111_1111_1111_1111,
                        (short) 0b1111_1111_1111_1111),

                createBinaryArithmeticCase(
                        "zero-operands", 258,
                        (short) 0b0000_0000_0000_0000,
                        (short) 0b0000_0000_0000_0000,
                        (short) 0b0000_0000_0000_0000));
        // spotless:on
    }

    /** Checks sign reversal while retaining the signed 16-bit result for the minimum word. */
    public List<MappingTestCase> createNegationCases() {
        return List.of(
                createUnaryArithmeticCase("positive-operand", 258, 7, -7),
                createUnaryArithmeticCase("negative-operand", 402, -7, 7),
                createUnaryArithmeticCase("zero-operand", 258, 0, 0),
                createUnaryArithmeticCase("minimum-word", 402, -32768, -32768));
    }

    /** Checks inversion of all sixteen bits, including Boolean words and a value with mixed bits. */
    public List<MappingTestCase> createBitwiseNotCases() {
        // Align the operand and expected result so inverted bits appear in the same column.
        // spotless:off
        return List.of(
                createUnaryArithmeticCase(
                        "zero-operand", 258,
                        (short) 0b0000_0000_0000_0000,
                        (short) 0b1111_1111_1111_1111),

                createUnaryArithmeticCase(
                        "all-bits-set", 402,
                        (short) 0b1111_1111_1111_1111,
                        (short) 0b0000_0000_0000_0000),

                createUnaryArithmeticCase(
                        "mixed-bits", 258,
                        (short) 0b0000_0000_0000_0111,
                        (short) 0b1111_1111_1111_1000),

                createUnaryArithmeticCase(
                        "minimum-word", 402,
                        (short) 0b1000_0000_0000_0000,
                        (short) 0b0111_1111_1111_1111));
        // spotless:on
    }

    /** Checks equal and distinct signed words, including zero and both 16-bit limits. */
    public List<MappingTestCase> createEqualityCases() {
        return List.of(
                createBinaryArithmeticCase("minimum-vs-minimum", 258, -32768, -32768, -1),
                createBinaryArithmeticCase("minimum-vs-negative-one", 402, -32768, -1, 0),
                createBinaryArithmeticCase("minimum-vs-zero", 258, -32768, 0, 0),
                createBinaryArithmeticCase("minimum-vs-positive-one", 402, -32768, 1, 0),
                createBinaryArithmeticCase("minimum-vs-maximum", 258, -32768, 32767, 0),
                createBinaryArithmeticCase("negative-one-vs-minimum", 402, -1, -32768, 0),
                createBinaryArithmeticCase("negative-one-vs-negative-one", 258, -1, -1, -1),
                createBinaryArithmeticCase("negative-one-vs-zero", 402, -1, 0, 0),
                createBinaryArithmeticCase("negative-one-vs-positive-one", 258, -1, 1, 0),
                createBinaryArithmeticCase("negative-one-vs-maximum", 402, -1, 32767, 0),
                createBinaryArithmeticCase("zero-vs-minimum", 258, 0, -32768, 0),
                createBinaryArithmeticCase("zero-vs-negative-one", 402, 0, -1, 0),
                createBinaryArithmeticCase("zero-vs-zero", 258, 0, 0, -1),
                createBinaryArithmeticCase("zero-vs-positive-one", 402, 0, 1, 0),
                createBinaryArithmeticCase("zero-vs-maximum", 258, 0, 32767, 0),
                createBinaryArithmeticCase("positive-one-vs-minimum", 402, 1, -32768, 0),
                createBinaryArithmeticCase("positive-one-vs-negative-one", 258, 1, -1, 0),
                createBinaryArithmeticCase("positive-one-vs-zero", 402, 1, 0, 0),
                createBinaryArithmeticCase("positive-one-vs-positive-one", 258, 1, 1, -1),
                createBinaryArithmeticCase("positive-one-vs-maximum", 402, 1, 32767, 0),
                createBinaryArithmeticCase("maximum-vs-minimum", 258, 32767, -32768, 0),
                createBinaryArithmeticCase("maximum-vs-negative-one", 402, 32767, -1, 0),
                createBinaryArithmeticCase("maximum-vs-zero", 258, 32767, 0, 0),
                createBinaryArithmeticCase("maximum-vs-positive-one", 402, 32767, 1, 0),
                createBinaryArithmeticCase("maximum-vs-maximum", 258, 32767, 32767, -1));
    }

    /** Checks signed less-than results when operands share a sign or their subtraction overflows. */
    public List<MappingTestCase> createLessThanCases() {
        return List.of(
                createBinaryArithmeticCase("minimum-vs-minimum", 258, -32768, -32768, 0),
                createBinaryArithmeticCase("minimum-vs-negative-one", 402, -32768, -1, -1),
                createBinaryArithmeticCase("minimum-vs-zero", 258, -32768, 0, -1),
                createBinaryArithmeticCase("minimum-vs-positive-one", 402, -32768, 1, -1),
                createBinaryArithmeticCase("minimum-vs-maximum", 258, -32768, 32767, -1),
                createBinaryArithmeticCase("negative-one-vs-minimum", 402, -1, -32768, 0),
                createBinaryArithmeticCase("negative-one-vs-negative-one", 258, -1, -1, 0),
                createBinaryArithmeticCase("negative-one-vs-zero", 402, -1, 0, -1),
                createBinaryArithmeticCase("negative-one-vs-positive-one", 258, -1, 1, -1),
                createBinaryArithmeticCase("negative-one-vs-maximum", 402, -1, 32767, -1),
                createBinaryArithmeticCase("zero-vs-minimum", 258, 0, -32768, 0),
                createBinaryArithmeticCase("zero-vs-negative-one", 402, 0, -1, 0),
                createBinaryArithmeticCase("zero-vs-zero", 258, 0, 0, 0),
                createBinaryArithmeticCase("zero-vs-positive-one", 402, 0, 1, -1),
                createBinaryArithmeticCase("zero-vs-maximum", 258, 0, 32767, -1),
                createBinaryArithmeticCase("positive-one-vs-minimum", 402, 1, -32768, 0),
                createBinaryArithmeticCase("positive-one-vs-negative-one", 258, 1, -1, 0),
                createBinaryArithmeticCase("positive-one-vs-zero", 402, 1, 0, 0),
                createBinaryArithmeticCase("positive-one-vs-positive-one", 258, 1, 1, 0),
                createBinaryArithmeticCase("positive-one-vs-maximum", 402, 1, 32767, -1),
                createBinaryArithmeticCase("maximum-vs-minimum", 258, 32767, -32768, 0),
                createBinaryArithmeticCase("maximum-vs-negative-one", 402, 32767, -1, 0),
                createBinaryArithmeticCase("maximum-vs-zero", 258, 32767, 0, 0),
                createBinaryArithmeticCase("maximum-vs-positive-one", 402, 32767, 1, 0),
                createBinaryArithmeticCase("maximum-vs-maximum", 258, 32767, 32767, 0));
    }

    /** Checks signed greater-than results when operands share a sign or their subtraction overflows. */
    public List<MappingTestCase> createGreaterThanCases() {
        return List.of(
                createBinaryArithmeticCase("minimum-vs-minimum", 258, -32768, -32768, 0),
                createBinaryArithmeticCase("minimum-vs-negative-one", 402, -32768, -1, 0),
                createBinaryArithmeticCase("minimum-vs-zero", 258, -32768, 0, 0),
                createBinaryArithmeticCase("minimum-vs-positive-one", 402, -32768, 1, 0),
                createBinaryArithmeticCase("minimum-vs-maximum", 258, -32768, 32767, 0),
                createBinaryArithmeticCase("negative-one-vs-minimum", 402, -1, -32768, -1),
                createBinaryArithmeticCase("negative-one-vs-negative-one", 258, -1, -1, 0),
                createBinaryArithmeticCase("negative-one-vs-zero", 402, -1, 0, 0),
                createBinaryArithmeticCase("negative-one-vs-positive-one", 258, -1, 1, 0),
                createBinaryArithmeticCase("negative-one-vs-maximum", 402, -1, 32767, 0),
                createBinaryArithmeticCase("zero-vs-minimum", 258, 0, -32768, -1),
                createBinaryArithmeticCase("zero-vs-negative-one", 402, 0, -1, -1),
                createBinaryArithmeticCase("zero-vs-zero", 258, 0, 0, 0),
                createBinaryArithmeticCase("zero-vs-positive-one", 402, 0, 1, 0),
                createBinaryArithmeticCase("zero-vs-maximum", 258, 0, 32767, 0),
                createBinaryArithmeticCase("positive-one-vs-minimum", 402, 1, -32768, -1),
                createBinaryArithmeticCase("positive-one-vs-negative-one", 258, 1, -1, -1),
                createBinaryArithmeticCase("positive-one-vs-zero", 402, 1, 0, -1),
                createBinaryArithmeticCase("positive-one-vs-positive-one", 258, 1, 1, 0),
                createBinaryArithmeticCase("positive-one-vs-maximum", 402, 1, 32767, 0),
                createBinaryArithmeticCase("maximum-vs-minimum", 258, 32767, -32768, -1),
                createBinaryArithmeticCase("maximum-vs-negative-one", 402, 32767, -1, -1),
                createBinaryArithmeticCase("maximum-vs-zero", 258, 32767, 0, -1),
                createBinaryArithmeticCase("maximum-vs-positive-one", 402, 32767, 1, -1),
                createBinaryArithmeticCase("maximum-vs-maximum", 258, 32767, 32767, 0));
    }

    /** Places the left operand below the right operand and checks storage outside the consumed stack cells. */
    private MappingTestCase createBinaryArithmeticCase(
            String name, int initialStackPointer, int leftOperand, int rightOperand, int expectedResult) {
        // Place the operands above the stack values that the mapping must preserve.
        Map<Integer, Integer> initialRamValues = createInitialRamValues(initialStackPointer);
        initialRamValues.put(initialStackPointer - 2, leftOperand);
        initialRamValues.put(initialStackPointer - 1, rightOperand);

        // The result replaces the left operand and the stack shrinks by one cell.
        Map<Integer, Integer> expectedRamValues = createPreservedRamExpectations(initialRamValues);
        expectedRamValues.put(0, initialStackPointer - 1);
        expectedRamValues.put(initialStackPointer - 2, expectedResult);

        // The consumed top cell remains visible without a required final value.
        expectedRamValues.remove(initialStackPointer - 1);
        return new MappingTestCase(name, initialRamValues, expectedRamValues);
    }

    /** Replaces the top operand in place while requiring the stack pointer and lower stack values to stay unchanged. */
    private MappingTestCase createUnaryArithmeticCase(
            String name, int initialStackPointer, int operand, int expectedResult) {
        // Keep the cell below the operand available to detect writes outside the unary operation.
        Map<Integer, Integer> initialRamValues = createInitialRamValues(initialStackPointer);
        initialRamValues.put(initialStackPointer - 1, operand);

        // Only the top value changes. The copied stack pointer remains the expected stack pointer.
        Map<Integer, Integer> expectedRamValues = createPreservedRamExpectations(initialRamValues);
        expectedRamValues.put(initialStackPointer - 1, expectedResult);
        return new MappingTestCase(name, initialRamValues, expectedRamValues);
    }

    /** Seeds pointers, temp storage and neighboring stack cells so unintended writes appear in the comparisons. */
    private Map<Integer, Integer> createInitialRamValues(int initialStackPointer) {
        // Distinct register values expose accidental changes to segment pointers and temp storage.
        Map<Integer, Integer> initialRamValues = new LinkedHashMap<>();
        initialRamValues.put(0, initialStackPointer);
        initialRamValues.put(1, 1000);
        initialRamValues.put(2, 1200);
        initialRamValues.put(3, 3000);
        initialRamValues.put(4, 4000);
        for (int address = 5; address <= 15; address++) {
            initialRamValues.put(address, 100 + address);
        }

        // Neighboring values reveal writes outside the operation's stack cells.
        initialRamValues.put(initialStackPointer - 4, 77);
        initialRamValues.put(initialStackPointer - 3, 99);
        initialRamValues.put(initialStackPointer - 2, 88);
        initialRamValues.put(initialStackPointer, 55);
        return initialRamValues;
    }

    /** Requires prepared cells to retain their values while allowing mappings to use scratch registers. */
    private Map<Integer, Integer> createPreservedRamExpectations(Map<Integer, Integer> initialRamValues) {
        // Initial values are expected to remain the same unless the case specifies a change.
        Map<Integer, Integer> expectedRamValues = new LinkedHashMap<>(initialRamValues);

        // Scratch registers remain visible without a required final value.
        expectedRamValues.remove(13);
        expectedRamValues.remove(14);
        expectedRamValues.remove(15);
        return expectedRamValues;
    }
}
