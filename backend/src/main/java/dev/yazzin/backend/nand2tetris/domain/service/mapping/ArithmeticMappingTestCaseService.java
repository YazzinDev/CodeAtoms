package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout.STACK_POINTER_ADDRESS;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MemoryTestLayout;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmArithmeticCommand;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Creates test programs and RAM expectations for arithmetic, bitwise and comparison VM mappings. */
@RequiredArgsConstructor
public final class ArithmeticMappingTestCaseService {
    public static final Set<String> SUPPORTED_PATTERNS =
            Set.of("add", "sub", "and", "or", "neg", "not", "eq", "lt", "gt");

    private static final String MODULE_NAME = "MappingValidation";

    @NonNull
    private final MappingRamPreparationService mappingRamPreparationService;

    /** Creates a one-command VM program for the validated arithmetic pattern. */
    public List<VmModule> createTestModules(String patternKey) {
        // Select the arithmetic command represented by the submitted pattern.
        VmArithmeticCommand command = switch (patternKey) {
            case "add" -> VmArithmeticCommand.ADD;
            case "sub" -> VmArithmeticCommand.SUB;
            case "and" -> VmArithmeticCommand.AND;
            case "or" -> VmArithmeticCommand.OR;
            case "neg" -> VmArithmeticCommand.NEG;
            case "not" -> VmArithmeticCommand.NOT;
            case "eq" -> VmArithmeticCommand.EQ;
            case "lt" -> VmArithmeticCommand.LT;
            case "gt" -> VmArithmeticCommand.GT;
            default -> throw new IllegalArgumentException("Unsupported arithmetic pattern: " + patternKey);
        };

        // Keep the tested command in its own module for isolated mapping compilation.
        VmInstruction testInstruction = new VmInstruction.Arithmetic(command);
        List<VmInstruction> testInstructions = List.of(testInstruction);
        VmModule testModule = new VmModule(MODULE_NAME, testInstructions);
        List<VmModule> testModules = List.of(testModule);
        return testModules;
    }

    /** Covers signed addition and both overflow directions with independently specified results. */
    public List<MappingTestCase> createAdditionCases() {
        List<MappingTestCase> testCases = List.of(
                createBinaryArithmeticCase("positive-operands", 258, 7, 3, 10),
                createBinaryArithmeticCase("negative-operand", 402, -7, 3, -4),
                createBinaryArithmeticCase("zero-operands", 258, 0, 0, 0),
                createBinaryArithmeticCase("positive-overflow", 402, 32767, 1, -32768),
                createBinaryArithmeticCase("negative-overflow", 258, -32768, -1, 32767));
        return testCases;
    }

    /** Covers left-minus-right subtraction, equal operands and both signed overflow directions. */
    public List<MappingTestCase> createSubtractionCases() {
        List<MappingTestCase> testCases = List.of(
                createBinaryArithmeticCase("positive-operands", 258, 7, 3, 4),
                createBinaryArithmeticCase("reversed-operands", 402, 3, 7, -4),
                createBinaryArithmeticCase("negative-operands", 258, -7, -3, -4),
                createBinaryArithmeticCase("equal-operands", 402, 7, 7, 0),
                createBinaryArithmeticCase("positive-overflow", 258, 32767, -1, -32768),
                createBinaryArithmeticCase("negative-overflow", 402, -32768, 1, 32767));
        return testCases;
    }

    /** Checks bitwise intersection, including zero, all set bits and the sign bit. */
    public List<MappingTestCase> createBitwiseAndCases() {
        // Align the operands and expected result so each bit position can be compared.
        // spotless:off
        List<MappingTestCase> testCases = List.of(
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
        return testCases;
    }

    /** Checks bitwise union, including zero, all set bits and complementary signed words. */
    public List<MappingTestCase> createBitwiseOrCases() {
        // Align the operands and expected result so each bit position can be compared.
        // spotless:off
        List<MappingTestCase> testCases = List.of(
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
        return testCases;
    }

    /** Checks sign reversal while retaining the signed 16-bit result for the minimum word. */
    public List<MappingTestCase> createNegationCases() {
        List<MappingTestCase> testCases = List.of(
                createUnaryArithmeticCase("positive-operand", 258, 7, -7),
                createUnaryArithmeticCase("negative-operand", 402, -7, 7),
                createUnaryArithmeticCase("zero-operand", 258, 0, 0),
                createUnaryArithmeticCase("minimum-word", 402, -32768, -32768));
        return testCases;
    }

    /** Checks inversion of all sixteen bits, including Boolean words and a value with mixed bits. */
    public List<MappingTestCase> createBitwiseNotCases() {
        // Align the operand and expected result so inverted bits appear in the same column.
        // spotless:off
        List<MappingTestCase> testCases = List.of(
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
        return testCases;
    }

    /** Checks equal and distinct signed words, including zero and both 16-bit limits. */
    public List<MappingTestCase> createEqualityCases() {
        List<MappingTestCase> testCases = List.of(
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
        return testCases;
    }

    /** Checks signed less-than results when operands share a sign or their subtraction overflows. */
    public List<MappingTestCase> createLessThanCases() {
        List<MappingTestCase> testCases = List.of(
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
        return testCases;
    }

    /** Checks signed greater-than results when operands share a sign or their subtraction overflows. */
    public List<MappingTestCase> createGreaterThanCases() {
        List<MappingTestCase> testCases = List.of(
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
        return testCases;
    }

    /** Places the left operand below the right operand and checks storage outside the consumed stack cells. */
    private MappingTestCase createBinaryArithmeticCase(
            String caseName, int initialStackPointer, int leftOperand, int rightOperand, int expectedResult) {
        // Place the operands above the stack values that the mapping must preserve.
        MemoryTestLayout memoryLayout = new MemoryTestLayout(initialStackPointer, 1000, 1200, 3000, 4000);
        Map<Integer, Integer> initialRamValues = mappingRamPreparationService.createInitialRamValues(memoryLayout);
        initialRamValues.put(initialStackPointer - 2, leftOperand);
        initialRamValues.put(initialStackPointer - 1, rightOperand);

        // The result replaces the left operand and the stack shrinks by one cell.
        Map<Integer, Integer> expectedRamValues =
                mappingRamPreparationService.createPreservedRamExpectations(initialRamValues);
        expectedRamValues.put(STACK_POINTER_ADDRESS, initialStackPointer - 1);
        expectedRamValues.put(initialStackPointer - 2, expectedResult);

        // The consumed top cell remains visible without a required final value.
        expectedRamValues.remove(initialStackPointer - 1);
        MappingTestCase testCase = new MappingTestCase(caseName, initialRamValues, expectedRamValues);
        return testCase;
    }

    /** Replaces the top operand in place while requiring the stack pointer and lower stack values to stay unchanged. */
    private MappingTestCase createUnaryArithmeticCase(
            String caseName, int initialStackPointer, int operandValue, int expectedResult) {
        // Keep the cell below the operand available to detect writes outside the unary operation.
        MemoryTestLayout memoryLayout = new MemoryTestLayout(initialStackPointer, 1000, 1200, 3000, 4000);
        Map<Integer, Integer> initialRamValues = mappingRamPreparationService.createInitialRamValues(memoryLayout);
        initialRamValues.put(initialStackPointer - 1, operandValue);

        // Only the top value changes. The copied stack pointer remains the expected stack pointer.
        Map<Integer, Integer> expectedRamValues =
                mappingRamPreparationService.createPreservedRamExpectations(initialRamValues);
        expectedRamValues.put(initialStackPointer - 1, expectedResult);
        MappingTestCase testCase = new MappingTestCase(caseName, initialRamValues, expectedRamValues);
        return testCase;
    }
}
