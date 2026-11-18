package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingCaseDefinition;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingRamCell;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenario;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenarioSet;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenarioValue;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Selects fixed mapping scenarios and resolves their RAM and ROM references after assembly. */
public final class MappingScenarioService {
    private final List<MappingScenarioSet> scenarioSets;

    /** Retains the bundled scenarios independently of the resource loader's collections. */
    public MappingScenarioService(List<MappingScenarioSet> scenarioSets) {
        this.scenarioSets = List.copyOf(scenarioSets);
    }

    /** Selects the test programs and their RAM definitions for the validated mapping pattern. */
    public List<MappingScenario> selectScenarios(String patternKey) {
        MappingScenarioSet scenarioSet = scenarioSets.stream()
                .filter(candidate -> candidate.pattern().equals(patternKey))
                .findFirst()
                .orElseThrow(() -> new InvalidVmHackMappingException("No scenarios for VM pattern: " + patternKey));
        return scenarioSet.programs();
    }

    /** Creates executable RAM cases by replacing only assembler address references in the stored definitions. */
    public List<MappingTestCase> resolveRamCases(
            MappingScenario scenario, Map<String, Integer> variableAddresses, Map<String, Integer> labelAddresses) {
        List<MappingTestCase> testCases = new ArrayList<>();
        for (MappingCaseDefinition caseDefinition : scenario.cases()) {
            MappingTestCase testCase = resolveTestCase(caseDefinition, variableAddresses, labelAddresses);
            testCases.add(testCase);
        }
        List<MappingTestCase> testCaseSnapshot = List.copyOf(testCases);
        return testCaseSnapshot;
    }

    /** Keeps each cell's initial and expected values together while leaving unconstrained results absent. */
    private MappingTestCase resolveTestCase(
            MappingCaseDefinition caseDefinition,
            Map<String, Integer> variableAddresses,
            Map<String, Integer> labelAddresses) {
        Map<Integer, Integer> initialRamValues = new LinkedHashMap<>();
        Map<Integer, Integer> expectedRamValues = new LinkedHashMap<>();
        for (MappingRamCell ramCell : caseDefinition.ramCells()) {
            int address = resolveScenarioValue(ramCell.address(), variableAddresses);
            int initialValue = resolveScenarioValue(ramCell.initialValue(), labelAddresses);
            initialRamValues.put(address, initialValue);

            // Null keeps the observed value in the report without imposing a final RAM value.
            if (ramCell.expectedValue() != null) {
                int expectedValue = resolveScenarioValue(ramCell.expectedValue(), labelAddresses);
                expectedRamValues.put(address, expectedValue);
            }
        }
        MappingTestCase testCase = new MappingTestCase(caseDefinition.name(), initialRamValues, expectedRamValues);
        return testCase;
    }

    /** Resolves a symbol against the supplied address table or returns the literal number. */
    private int resolveScenarioValue(MappingScenarioValue value, Map<String, Integer> symbolAddresses) {
        return switch (value) {
            case MappingScenarioValue.Literal literal -> literal.value();
            case MappingScenarioValue.Symbol symbol -> {
                Integer symbolAddress = symbolAddresses.get(symbol.name());
                if (symbolAddress == null) {
                    throw new InvalidVmHackMappingException("Unresolved scenario symbol: " + symbol.name());
                }
                yield symbolAddress;
            }
        };
    }
}
