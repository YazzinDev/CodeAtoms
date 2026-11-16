package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Arithmetic and bitwise RAM cases")
class ArithmeticMappingTestCaseServiceTest {
    @Test
    @DisplayName("Addition expectations follow signed 16-bit sums and preserve surrounding VM storage")
    void definesAdditionExpectations() {
        // Arrange
        ArithmeticMappingTestCaseService service = new ArithmeticMappingTestCaseService();

        // Act
        List<MappingTestCase> cases = service.createAdditionCases();

        // Assert
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int leftOperand = testCase.initialRamValues().get(initialStackPointer - 2);
            int rightOperand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues())
                    .containsEntry(initialStackPointer - 2, (int) (short) (leftOperand + rightOperand));
            assertBinaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    @Test
    @DisplayName("Subtraction expectations follow left minus right with signed 16-bit overflow")
    void definesSubtractionExpectations() {
        // Arrange
        ArithmeticMappingTestCaseService service = new ArithmeticMappingTestCaseService();

        // Act
        List<MappingTestCase> cases = service.createSubtractionCases();

        // Assert
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int leftOperand = testCase.initialRamValues().get(initialStackPointer - 2);
            int rightOperand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues())
                    .containsEntry(initialStackPointer - 2, (int) (short) (leftOperand - rightOperand));
            assertBinaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    @Test
    @DisplayName("AND expectations keep only shared bits and consume one stack word")
    void definesBitwiseAndExpectations() {
        // Arrange
        ArithmeticMappingTestCaseService service = new ArithmeticMappingTestCaseService();

        // Act
        List<MappingTestCase> cases = service.createBitwiseAndCases();

        // Assert
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int leftOperand = testCase.initialRamValues().get(initialStackPointer - 2);
            int rightOperand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues()).containsEntry(initialStackPointer - 2, leftOperand & rightOperand);
            assertBinaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    @Test
    @DisplayName("OR expectations keep bits from either operand and consume one stack word")
    void definesBitwiseOrExpectations() {
        // Arrange
        ArithmeticMappingTestCaseService service = new ArithmeticMappingTestCaseService();

        // Act
        List<MappingTestCase> cases = service.createBitwiseOrCases();

        // Assert
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int leftOperand = testCase.initialRamValues().get(initialStackPointer - 2);
            int rightOperand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues()).containsEntry(initialStackPointer - 2, leftOperand | rightOperand);
            assertBinaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    @Test
    @DisplayName("Negation expectations preserve stack depth and wrap the minimum signed word")
    void definesNegationExpectations() {
        // Arrange
        ArithmeticMappingTestCaseService service = new ArithmeticMappingTestCaseService();

        // Act
        List<MappingTestCase> cases = service.createNegationCases();

        // Assert
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int operand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues()).containsEntry(initialStackPointer - 1, (int) (short) -operand);
            assertUnaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    @Test
    @DisplayName("NOT expectations invert every bit while preserving stack depth")
    void definesBitwiseNotExpectations() {
        // Arrange
        ArithmeticMappingTestCaseService service = new ArithmeticMappingTestCaseService();

        // Act
        List<MappingTestCase> cases = service.createBitwiseNotCases();

        // Assert
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int operand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues()).containsEntry(initialStackPointer - 1, ~operand);
            assertUnaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    /** Checks that binary cases consume the top operand without prescribing its unused final value. */
    private void assertBinaryStackEffect(MappingTestCase testCase) {
        int initialStackPointer = testCase.initialRamValues().get(0);
        assertThat(testCase.expectedRamValues())
                .containsEntry(0, initialStackPointer - 1)
                .doesNotContainKey(initialStackPointer - 1);
    }

    /** Checks that unary cases preserve the stack pointer and the word immediately below their operand. */
    private void assertUnaryStackEffect(MappingTestCase testCase) {
        int initialStackPointer = testCase.initialRamValues().get(0);
        assertThat(testCase.expectedRamValues())
                .containsEntry(0, initialStackPointer)
                .containsEntry(initialStackPointer - 2, 88);
    }

    /** Checks preserved pointers, temp cells and neighboring stack values while allowing scratch storage to change. */
    private void assertPreservedVmStorage(MappingTestCase testCase) {
        int initialStackPointer = testCase.initialRamValues().get(0);
        assertThat(testCase.expectedRamValues())
                .containsEntry(initialStackPointer - 4, 77)
                .containsEntry(initialStackPointer - 3, 99)
                .containsEntry(initialStackPointer, 55)
                .doesNotContainKeys(13, 14, 15);
        for (int address = 1; address <= 12; address++) {
            assertThat(testCase.initialRamValues().get(address)).isNotZero();
            assertThat(testCase.expectedRamValues())
                    .containsEntry(address, testCase.initialRamValues().get(address));
        }
    }
}
