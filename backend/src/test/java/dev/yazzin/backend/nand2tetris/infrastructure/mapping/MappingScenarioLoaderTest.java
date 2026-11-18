package dev.yazzin.backend.nand2tetris.infrastructure.mapping;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenario;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenarioSet;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.MappingScenarioService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Bundled mapping scenario coverage and RAM definitions")
class MappingScenarioLoaderTest {
    private final MappingScenarioLoader scenarioLoader = new MappingScenarioLoader();

    @Test
    @DisplayName("The catalog supplies all 32 mapping variants with 71 programs and 618 RAM cases")
    void loadsCompleteCatalog() {
        // Arrange
        List<String> expectedPatterns = List.of(
                "add",
                "sub",
                "and",
                "or",
                "neg",
                "not",
                "eq",
                "lt",
                "gt",
                "push constant {}",
                "push local {}",
                "push argument {}",
                "push this {}",
                "push that {}",
                "push temp {}",
                "push pointer 0",
                "push pointer 1",
                "push static {}",
                "pop local {}",
                "pop argument {}",
                "pop this {}",
                "pop that {}",
                "pop temp {}",
                "pop pointer 0",
                "pop pointer 1",
                "pop static {}",
                "label {}",
                "goto {}",
                "if-goto {}",
                "function {} {}",
                "call {} {}",
                "return");

        // Act
        List<MappingScenarioSet> scenarioSets = scenarioLoader.loadScenarioSets();
        List<MappingScenario> programs = scenarioSets.stream()
                .flatMap(scenarioSet -> scenarioSet.programs().stream())
                .toList();
        int caseCount =
                programs.stream().mapToInt(program -> program.cases().size()).sum();

        // Assert
        assertThat(scenarioSets)
                .extracting(MappingScenarioSet::pattern)
                .containsExactlyInAnyOrderElementsOf(expectedPatterns);
        assertThat(programs).hasSize(71);
        assertThat(caseCount).isEqualTo(618);
        assertThat(scenarioSets).allSatisfy(scenarioSet -> {
            assertThat(scenarioSet.programs())
                    .extracting(MappingScenario::module)
                    .doesNotHaveDuplicates();
            assertThat(scenarioSet.programs().stream().flatMap(program -> program.cases().stream()))
                    .extracting(caseDefinition -> caseDefinition.name())
                    .doesNotHaveDuplicates();
        });
    }

    @Test
    @DisplayName("Every scenario has unique observed addresses, signed word values and unconstrained scratch registers")
    void resolvesCompleteRamDefinitions() {
        // Arrange
        List<MappingScenarioSet> scenarioSets = scenarioLoader.loadScenarioSets();
        MappingScenarioService scenarioService = new MappingScenarioService(scenarioSets);
        Map<String, Integer> variableAddresses = Map.of(
                "Validation.padding",
                51,
                "Main.0",
                81,
                "Main.1",
                82,
                "Main.3",
                29,
                "Helper.0",
                92,
                "Helper.1",
                93,
                "Helper.3",
                94);
        Map<String, Integer> labelAddresses = Map.of("MappingReturn.first", 43, "MappingReturn.second", 49);
        List<MappingScenario> programs = scenarioSets.stream()
                .flatMap(scenarioSet -> scenarioSet.programs().stream())
                .toList();

        for (MappingScenario program : programs) {
            // Act
            List<MappingTestCase> testCases =
                    scenarioService.resolveRamCases(program, variableAddresses, labelAddresses);

            // Assert
            for (int caseIndex = 0; caseIndex < testCases.size(); caseIndex++) {
                MappingTestCase testCase = testCases.get(caseIndex);
                int declaredCellCount =
                        program.cases().get(caseIndex).ramCells().size();
                assertThat(testCase.initialRamValues()).as(testCase.name()).hasSize(declaredCellCount);
                assertThat(testCase.initialRamValues().keySet())
                        .allSatisfy(address -> assertThat(address).isBetween(0, 32767));
                assertThat(testCase.initialRamValues().values())
                        .allSatisfy(value -> assertThat(value).isBetween(-32768, 32767));
                assertThat(testCase.expectedRamValues().values())
                        .allSatisfy(value -> assertThat(value).isBetween(-32768, 32767));
                assertThat(testCase.expectedRamValues()).doesNotContainKeys(13, 14, 15);
            }
        }
    }
}
