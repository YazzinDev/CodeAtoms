package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmArithmeticCommand;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Isolated mapping programs and machine-state comparisons")
class VmHackMappingValidationProgramServiceTest {
    private final VmHackMappingValidationProgramService service =
            new VmHackMappingValidationProgramService(new ArithmeticMappingTestCaseService());

    @ParameterizedTest
    @CsvSource({
        "add, ADD, 5",
        "sub, SUB, 6",
        "and, AND, 5",
        "or, OR, 5",
        "neg, NEG, 4",
        "not, NOT, 4",
        "eq, EQ, 25",
        "lt, LT, 25",
        "gt, GT, 25"
    })
    @DisplayName("The submitted command selects its matching VM instruction and nonempty case group")
    void selectsMatchingInstructionAndCases(String vmPattern, VmArithmeticCommand command, int caseCount) {
        // Arrange
        VmHackMapping mapping = new VmHackMapping(" " + vmPattern + " ", List.of("@0"));

        // Act
        MappingTestSuite testSuite = service.createTestSuite(mapping);

        // Assert
        assertThat(testSuite.vmModule().module().instructions()).containsExactly(new VmInstruction.Arithmetic(command));
        assertThat(testSuite.cases()).hasSize(caseCount);
        assertThat(testSuite.cases()).extracting(MappingTestCase::name).doesNotHaveDuplicates();
    }

    @Test
    @DisplayName("Returns expected and actual values when the stack pointer is wrong")
    void reportsFailedRamCheck() {
        // Arrange
        MappingTestCase testCase = new MappingTestCase("addition", Map.of(0, 258, 256, 7), Map.of(0, 257, 256, 10));
        CpuExecutionResult execution =
                new CpuExecutionResult(CpuExecutionResult.StopReason.COMPLETED, 9, 9, Map.of(0, 258, 256, 10));

        // Act
        MappingValidationResult result = service.compareResults("add", List.of(testCase), List.of(execution), 9);

        // Assert
        assertThat(result.passed()).isFalse();
        assertThat(result.cases().getFirst().passed()).isFalse();
        assertThat(result.cases().getFirst().ramChecks())
                .containsExactly(new RamValueCheck(0, 258, 257, 258, false), new RamValueCheck(256, 7, 10, 10, true));
    }

    @Test
    @DisplayName("Reports cells without expected values without using them to approve or fail the mapping")
    void retainsUnconstrainedRamValues() {
        // Arrange
        MappingTestCase testCase =
                new MappingTestCase("addition", Map.of(0, 258, 256, 7, 257, 3, 13, 113), Map.of(0, 257, 256, 10));
        CpuExecutionResult execution = new CpuExecutionResult(
                CpuExecutionResult.StopReason.COMPLETED, 9, 9, Map.of(0, 257, 256, 10, 257, 42, 13, -1));

        // Act
        MappingValidationResult result = service.compareResults("add", List.of(testCase), List.of(execution), 9);

        // Assert
        assertThat(result.passed()).isTrue();
        assertThat(result.cases().getFirst().passed()).isTrue();
        assertThat(result.cases().getFirst().ramChecks())
                .containsExactly(
                        new RamValueCheck(0, 258, 257, 257, true),
                        new RamValueCheck(13, 113, null, -1, null),
                        new RamValueCheck(256, 7, 10, 10, true),
                        new RamValueCheck(257, 3, null, 42, null));
        assertThat(result.cases().getFirst().ramChecks())
                .filteredOn(check -> check.expectedValue() == null)
                .allSatisfy(check -> assertThat(check.passed()).isNull());
    }

    @ParameterizedTest
    @CsvSource({"CYCLE_LIMIT_EXCEEDED, 0", "INVALID_PC, 10", "COMPLETED, 8"})
    @DisplayName("Matching RAM cannot pass without completion at the expected exit")
    void rejectsIncorrectExecutionEnd(CpuExecutionResult.StopReason stopReason, int actualProgramCounter) {
        // Arrange
        MappingTestCase testCase = new MappingTestCase("addition", Map.of(0, 258), Map.of(0, 257));
        CpuExecutionResult execution = new CpuExecutionResult(stopReason, actualProgramCounter, 10000, Map.of(0, 257));

        // Act
        MappingValidationResult result = service.compareResults("add", List.of(testCase), List.of(execution), 9);

        // Assert
        assertThat(result.passed()).isFalse();
        assertThat(result.cases().getFirst().ramChecks()).allMatch(RamValueCheck::passed);
        assertThat(result.cases().getFirst().passed()).isFalse();
    }

    @Test
    @DisplayName("One failed case makes the complete mapping fail even when another case passes")
    void rejectsPartiallyPassingMapping() {
        // Arrange
        MappingTestCase firstCase = new MappingTestCase("first", Map.of(0, 258), Map.of(0, 257));
        MappingTestCase secondCase = new MappingTestCase("second", Map.of(0, 402), Map.of(0, 401));
        CpuExecutionResult firstExecution =
                new CpuExecutionResult(CpuExecutionResult.StopReason.COMPLETED, 9, 9, Map.of(0, 257));
        CpuExecutionResult secondExecution =
                new CpuExecutionResult(CpuExecutionResult.StopReason.COMPLETED, 9, 9, Map.of(0, 402));

        // Act
        MappingValidationResult result = service.compareResults(
                "add", List.of(firstCase, secondCase), List.of(firstExecution, secondExecution), 9);

        // Assert
        assertThat(result.passed()).isFalse();
        assertThat(result.cases()).extracting(MappingCaseResult::passed).containsExactly(true, false);
    }

    @Test
    @DisplayName("Only a mapping with a defined case group can be validated")
    void rejectsOtherVmCommands() {
        // Arrange
        VmHackMapping mapping = new VmHackMapping("push constant {value}", List.of("@0"));

        // Act
        // Assert
        assertThatThrownBy(() -> service.createTestSuite(mapping))
                .isInstanceOf(InvalidVmHackMappingException.class)
                .hasMessageContaining("No semantic test cases are defined", "push constant {value}");
    }
}
