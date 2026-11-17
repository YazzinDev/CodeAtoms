package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Branch mapping test operands and RAM expectations")
class BranchMappingTestCaseServiceTest {
    private final MappingRamPreparationService ramPreparationService = new MappingRamPreparationService();
    private final BranchMappingTestCaseService service = new BranchMappingTestCaseService(ramPreparationService);

    @ParameterizedTest
    @CsvSource({"label {}, 2", "goto {}, 2", "if-goto {}, 10"})
    @DisplayName("Each branch uses distinct target names and two stack positions")
    void createsDistinctTargetsAndLayouts(String pattern, int casesPerProgram) {
        // Arrange
        List<VmModule> testModules = service.createTestModules(pattern);

        // Act
        List<MappingTestCase> forwardCases = service.createTestCases(testModules.getFirst());
        List<MappingTestCase> backwardCases = service.createTestCases(testModules.getLast());

        // Assert
        assertThat(testModules).hasSize(2);
        assertThat(testModules.getFirst().instructions().getFirst())
                .isNotEqualTo(testModules.getLast().instructions().getFirst());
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
        List<VmModule> testModules = service.createTestModules("if-goto {}");
        VmModule testModule = testModules.getFirst();

        // Act
        List<MappingTestCase> testCases = service.createTestCases(testModule);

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
        List<VmModule> testModules = service.createTestModules(pattern);
        VmModule testModule = testModules.getFirst();

        // Act
        List<MappingTestCase> testCases = service.createTestCases(testModule);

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
        List<VmModule> testModules = service.createTestModules("goto {}");

        // Act
        VmModule testModule = testModules.getFirst();
        VmInstruction.Goto jump = (VmInstruction.Goto) testModule.instructions().getFirst();
        VmInstruction.Label targetDeclaration = new VmInstruction.Label(jump.label());

        // Assert
        assertThat(testModule.instructions()).contains(targetDeclaration);
    }
}
