package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenario;
import dev.yazzin.backend.support.mapping.MappingScenarioFixtures;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.assertj.core.groups.Tuple;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Arithmetic, bitwise and comparison RAM cases")
class ArithmeticMappingScenarioTest {
    @Test
    @DisplayName("Addition expectations follow signed 16-bit sums and preserve surrounding VM storage")
    void definesAdditionExpectations() {
        // Arrange
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("add").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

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
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("sub").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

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
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("and").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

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
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("or").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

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
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("neg").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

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
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("not").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

        // Assert
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int operand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues()).containsEntry(initialStackPointer - 1, ~operand);
            assertUnaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    @Test
    @DisplayName("Equality checks every pair of negative, zero, positive and boundary values")
    void definesEqualityExpectations() {
        // Arrange
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("eq").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

        // Assert
        assertComparisonOperandCoverage(cases);
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int leftOperand = testCase.initialRamValues().get(initialStackPointer - 2);
            int rightOperand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues())
                    .containsEntry(initialStackPointer - 2, leftOperand == rightOperand ? -1 : 0);
            assertBinaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    @Test
    @DisplayName("Less-than expectations use signed ordering even when subtraction would overflow")
    void definesLessThanExpectations() {
        // Arrange
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("lt").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

        // Assert
        assertComparisonOperandCoverage(cases);
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int leftOperand = testCase.initialRamValues().get(initialStackPointer - 2);
            int rightOperand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues())
                    .containsEntry(initialStackPointer - 2, leftOperand < rightOperand ? -1 : 0);
            assertBinaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    @Test
    @DisplayName("Greater-than expectations use signed ordering even when subtraction would overflow")
    void definesGreaterThanExpectations() {
        // Arrange
        MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

        // Act
        MappingScenario testScenario = service.selectScenarios("gt").getFirst();
        List<MappingTestCase> cases = service.resolveRamCases(testScenario, Map.of(), Map.of());

        // Assert
        assertComparisonOperandCoverage(cases);
        assertThat(cases).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int leftOperand = testCase.initialRamValues().get(initialStackPointer - 2);
            int rightOperand = testCase.initialRamValues().get(initialStackPointer - 1);
            assertThat(testCase.expectedRamValues())
                    .containsEntry(initialStackPointer - 2, leftOperand > rightOperand ? -1 : 0);
            assertBinaryStackEffect(testCase);
            assertPreservedVmStorage(testCase);
        });
    }

    /** Checks all 25 operand pairs and two stack positions so comparisons cover both signs and 16-bit limits. */
    private void assertComparisonOperandCoverage(List<MappingTestCase> cases) {
        List<Integer> comparisonOperands = List.of(-32768, -1, 0, 1, 32767);
        List<Tuple> expectedOperandPairs = new ArrayList<>();
        for (int leftOperand : comparisonOperands) {
            for (int rightOperand : comparisonOperands) {
                expectedOperandPairs.add(tuple(leftOperand, rightOperand));
            }
        }

        assertThat(cases)
                .extracting(testCase -> {
                    Map<Integer, Integer> initialRamValues = testCase.initialRamValues();
                    int initialStackPointer = initialRamValues.get(0);
                    return tuple(
                            initialRamValues.get(initialStackPointer - 2),
                            initialRamValues.get(initialStackPointer - 1));
                })
                .containsExactlyInAnyOrderElementsOf(expectedOperandPairs);
        assertThat(cases)
                .extracting(testCase -> testCase.initialRamValues().get(0))
                .containsOnly(258, 402);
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
