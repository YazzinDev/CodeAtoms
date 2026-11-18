package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenario;
import dev.yazzin.backend.support.mapping.MappingScenarioFixtures;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Mapping scenario address resolution")
class MappingScenarioServiceTest {
    private final MappingScenarioService scenarioService = MappingScenarioFixtures.createScenarioService();

    @ParameterizedTest
    @CsvSource({"push static {}, Main.3", "return, MappingReturn.first"})
    @DisplayName("An unresolved RAM or ROM reference fails before execution")
    void rejectsMissingAddress(String pattern, String reference) {
        // Arrange
        MappingScenario testScenario = scenarioService.selectScenarios(pattern).getFirst();

        // Act
        // Assert
        assertThatThrownBy(() -> scenarioService.resolveRamCases(testScenario, Map.of(), Map.of()))
                .isInstanceOf(InvalidVmHackMappingException.class)
                .hasMessageContaining(reference);
    }

    @Test
    @DisplayName("Return label relocation changes saved addresses without changing fixed expectations")
    void resolvesReturnLabelsIndependentlyOfExpectedValues() {
        // Arrange
        MappingScenario testScenario = scenarioService.selectScenarios("return").getFirst();
        Map<String, Integer> firstLabelAddresses = Map.of("MappingReturn.first", 43, "MappingReturn.second", 49);
        Map<String, Integer> movedLabelAddresses = Map.of("MappingReturn.first", 143, "MappingReturn.second", 149);

        // Act
        List<MappingTestCase> firstCases = scenarioService.resolveRamCases(testScenario, Map.of(), firstLabelAddresses);
        List<MappingTestCase> movedCases = scenarioService.resolveRamCases(testScenario, Map.of(), movedLabelAddresses);

        // Assert
        assertThat(movedCases).hasSize(80);
        for (int caseIndex = 0; caseIndex < firstCases.size(); caseIndex++) {
            MappingTestCase firstCase = firstCases.get(caseIndex);
            MappingTestCase movedCase = movedCases.get(caseIndex);
            int calleeFrameBase = firstCase.initialRamValues().get(1);
            int savedReturnSlot = calleeFrameBase - 5;
            assertThat(movedCase.name()).isEqualTo(firstCase.name());
            assertThat(movedCase.expectedRamValues()).isEqualTo(firstCase.expectedRamValues());
            assertThat(movedCase.initialRamValues().get(savedReturnSlot))
                    .isEqualTo(firstCase.initialRamValues().get(savedReturnSlot) + 100);
        }
    }
}
