package dev.yazzin.backend.support.mapping;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenario;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenarioSet;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.service.mapping.MappingScenarioService;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.MappingScenarioLoader;
import java.util.List;
import java.util.stream.Stream;

/** Supplies bundled scenarios to semantic expectation tests and validation orchestration tests. */
public final class MappingScenarioFixtures {
    private static final List<MappingScenarioSet> SCENARIO_SETS = new MappingScenarioLoader().loadScenarioSets();

    private MappingScenarioFixtures() {}

    /** Uses the same bundled scenarios as production while keeping expected test results independently specified. */
    public static MappingScenarioService createScenarioService() {
        MappingScenarioService scenarioService = new MappingScenarioService(SCENARIO_SETS);
        return scenarioService;
    }

    /** Supplies every bundled test program with its RAM definitions. */
    public static Stream<MappingScenario> scenarios() {
        return SCENARIO_SETS.stream().flatMap(scenarioSet -> scenarioSet.programs().stream());
    }

    /** Finds the scenario for one concrete VM instruction and module name. */
    public static MappingScenario testScenario(String moduleName, VmInstruction testedInstruction) {
        MappingScenario testScenario = scenarios()
                .filter(scenario -> scenario.module().moduleName().equals(moduleName))
                .filter(scenario -> scenario.module().instructions().getFirst().equals(testedInstruction))
                .findFirst()
                .orElseThrow();
        return testScenario;
    }
}
