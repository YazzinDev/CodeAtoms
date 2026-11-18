package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenario;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.support.mapping.MappingScenarioFixtures;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Branch mapping test operands and RAM expectations")
class BranchMappingScenarioTest {
    private final MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

    @ParameterizedTest
    @CsvSource({"label {}, 2", "goto {}, 2", "if-goto {}, 10"})
    @DisplayName("Each branch uses distinct target names and two stack positions")
    void createsDistinctTargetsAndLayouts(String pattern, int casesPerProgram) {
        // Arrange
        List<MappingScenario> testScenarios = service.selectScenarios(pattern);

        // Act
        List<MappingTestCase> forwardCases = service.resolveRamCases(testScenarios.getFirst(), Map.of(), Map.of());
        List<MappingTestCase> backwardCases = service.resolveRamCases(testScenarios.getLast(), Map.of(), Map.of());

        // Assert
        assertThat(testScenarios).hasSize(2);
        assertThat(testScenarios.getFirst().module().instructions().getFirst())
                .isNotEqualTo(testScenarios.getLast().module().instructions().getFirst());
        assertThat(forwardCases).hasSize(casesPerProgram);
        assertThat(backwardCases).hasSize(casesPerProgram);
        assertThat(forwardCases)
                .extracting(testCase -> testCase.initialRamValues().get(0))
                .containsOnly(256, 400);
        assertThat(forwardCases).extracting(MappingTestCase::name).doesNotHaveDuplicates();
        assertThat(backwardCases).extracting(MappingTestCase::name).doesNotHaveDuplicates();
    }

    @ParameterizedTest
    @CsvSource({"0, 1", "1, 2", "-1, 2", "32767, 2", "-32768, 2"})
    @DisplayName("If-goto consumes exactly one value and jumps for every nonzero condition")
    void expectsConditionalPathAndConsumedOperand(int conditionValue, int expectedPath) {
        // Arrange
        MappingScenario testScenario = service.selectScenarios("if-goto {}").getFirst();

        // Act
        List<MappingTestCase> testCases = service.resolveRamCases(testScenario, Map.of(), Map.of());

        // Assert
        assertThat(testCases)
                .filteredOn(testCase -> {
                    int conditionAddress = testCase.initialRamValues().get(0) - 1;
                    boolean matchesCondition = testCase.initialRamValues().get(conditionAddress) == conditionValue;
                    return matchesCondition;
                })
                .hasSize(2)
                .allSatisfy(testCase -> {
                    int stackPointer = testCase.initialRamValues().get(0);
                    assertThat(testCase.expectedRamValues())
                            .containsEntry(0, stackPointer - 1)
                            .containsEntry(16, expectedPath)
                            .containsEntry(stackPointer - 2, 88)
                            .containsEntry(stackPointer, 55)
                            .doesNotContainKeys(stackPointer - 1, 13, 14, 15);
                });
    }

    @ParameterizedTest
    @ValueSource(strings = {"label {}", "goto {}"})
    @DisplayName("Label and goto preserve stack contents, segment pointers and temporary registers")
    void preservesVmMemory(String pattern) {
        // Arrange
        MappingScenario testScenario = service.selectScenarios(pattern).getFirst();

        // Act
        List<MappingTestCase> testCases = service.resolveRamCases(testScenario, Map.of(), Map.of());

        // Assert
        assertThat(testCases).allSatisfy(testCase -> {
            int stackPointer = testCase.initialRamValues().get(0);
            assertThat(testCase.expectedRamValues())
                    .containsEntry(0, stackPointer)
                    .containsEntry(stackPointer - 1, 66)
                    .containsEntry(5, 105)
                    .containsEntry(12, 112)
                    .containsEntry(16, 2)
                    .doesNotContainKeys(13, 14, 15);
            for (int pointerAddress = 1; pointerAddress <= 4; pointerAddress++) {
                int initialPointer = testCase.initialRamValues().get(pointerAddress);
                assertThat(testCase.expectedRamValues()).containsEntry(pointerAddress, initialPointer);
            }
        });
    }

    @Test
    @DisplayName("Jump modules declare their target without requiring a label mapping")
    void suppliesTargetDeclarationForLinking() {
        // Arrange
        MappingScenario testScenario = service.selectScenarios("goto {}").getFirst();

        // Act
        VmModule testModule = testScenario.module();
        VmInstruction.Goto jump = (VmInstruction.Goto) testModule.instructions().getFirst();
        VmInstruction.Label targetDeclaration = new VmInstruction.Label(jump.label());

        // Assert
        assertThat(testModule.instructions()).contains(targetDeclaration);
    }
}
