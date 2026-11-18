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

@DisplayName("Function mapping programs and saved frame expectations")
class FunctionMappingScenarioTest {
    private final MappingScenarioService service = MappingScenarioFixtures.createScenarioService();

    @ParameterizedTest
    @CsvSource({"function {} {}, 6, 2", "call {} {}, 6, 2", "return, 1, 80"})
    @DisplayName("Function command cases vary operands, layouts and return destinations")
    void createsExpectedCaseGroups(String pattern, int programCount, int casesPerProgram) {
        // Arrange
        Map<String, Integer> labelAddresses = Map.of("MappingReturn.first", 43, "MappingReturn.second", 49);

        // Act
        List<MappingScenario> testScenarios = service.selectScenarios(pattern);

        // Assert
        assertThat(testScenarios).hasSize(programCount).allSatisfy(testScenario -> {
            List<MappingTestCase> testCases = service.resolveRamCases(testScenario, Map.of(), labelAddresses);
            assertThat(testCases).hasSize(casesPerProgram);
            assertThat(testCases).extracting(MappingTestCase::name).doesNotHaveDuplicates();
        });
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 1, 3})
    @DisplayName("Function initializes exactly its local slots and preserves the caller cells and segment pointers")
    void definesFunctionInitialization(int localCount) {
        // Arrange
        VmInstruction function = new VmInstruction.Function("Main.compute", localCount);
        MappingScenario testScenario = MappingScenarioFixtures.testScenario("MappingFunction", function);

        // Act
        List<MappingTestCase> testCases = service.resolveRamCases(testScenario, Map.of(), Map.of());

        // Assert
        assertThat(testCases).hasSize(2).allSatisfy(testCase -> {
            int initialStackPointer = testCase.initialRamValues().get(0);
            int expectedStackPointer = initialStackPointer + localCount;
            assertThat(testCase.initialRamValues()).containsEntry(initialStackPointer, 700);
            assertThat(testCase.expectedRamValues())
                    .containsEntry(0, expectedStackPointer)
                    .containsEntry(1, initialStackPointer)
                    .containsEntry(initialStackPointer - 1, 66)
                    .containsEntry(expectedStackPointer, 700 + localCount)
                    .doesNotContainKeys(13, 14, 15);
            for (int localAddress = initialStackPointer; localAddress < expectedStackPointer; localAddress++) {
                assertThat(testCase.expectedRamValues()).containsEntry(localAddress, 0);
            }
        });
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 1, 3})
    @DisplayName("Call saves pointers in frame order and moves ARG below the supplied arguments")
    void definesCallFrame(int argumentCount) {
        // Arrange
        VmInstruction call = new VmInstruction.Call("Helper.run", argumentCount);
        MappingScenario testScenario = MappingScenarioFixtures.testScenario("MappingFunction", call);

        // Act
        List<MappingTestCase> testCases = service.resolveRamCases(testScenario, Map.of(), Map.of());
        MappingTestCase testCase = testCases.getFirst();

        // Assert
        assertThat(testCase.initialRamValues())
                .containsEntry(0, 256)
                .containsEntry(16, 0)
                .containsEntry(17, 0);
        assertThat(testCase.expectedRamValues())
                .containsEntry(0, 261)
                .containsEntry(1, 261)
                .containsEntry(2, 256 - argumentCount)
                .containsEntry(3, 3000)
                .containsEntry(4, 4000)
                .containsEntry(257, 240)
                .containsEntry(258, 232)
                .containsEntry(259, 3000)
                .containsEntry(260, 4000)
                .containsEntry(261, 705)
                .containsEntry(255, 66)
                .containsEntry(16, 1)
                .containsEntry(17, 1)
                .doesNotContainKeys(256, 13, 14, 15);
    }

    @ParameterizedTest
    @CsvSource({"0, 256", "3, 253"})
    @DisplayName("Return restores saved pointers and releases the callee frame while keeping its result")
    void definesReturnFrame(int argumentCount, int returnDestination) {
        // Arrange
        MappingScenario testScenario = service.selectScenarios("return").getFirst();
        Map<String, Integer> labelAddresses = Map.of("MappingReturn.first", 43, "MappingReturn.second", 49);

        // Act
        List<MappingTestCase> testCases = service.resolveRamCases(testScenario, Map.of(), labelAddresses);

        // Assert
        assertThat(testCases)
                .filteredOn(testCase -> {
                    Map<Integer, Integer> initialRam = testCase.initialRamValues();
                    boolean matchesFrame = initialRam.get(0) == 264 && initialRam.get(2) == returnDestination;
                    return matchesFrame;
                })
                .hasSize(10)
                .allSatisfy(testCase -> {
                    int returnValue = testCase.initialRamValues().get(263);
                    assertThat(testCase.initialRamValues())
                            .containsEntry(1, 261)
                            .containsEntry(3, 3500)
                            .containsEntry(4, 4500);
                    assertThat(testCase.initialRamValues().get(256)).isIn(43, 49);
                    assertThat(testCase.expectedRamValues())
                            .containsEntry(0, returnDestination + 1)
                            .containsEntry(1, 240)
                            .containsEntry(2, 232)
                            .containsEntry(3, 3000)
                            .containsEntry(4, 4000)
                            .containsEntry(returnDestination, returnValue)
                            .containsEntry(264, 708)
                            .doesNotContainKeys(returnDestination + 1, 260, 261, 262, 263, 13, 14, 15);
                    int savedReturnAddress = testCase.initialRamValues().get(256);
                    int expectedPath = savedReturnAddress == 43 ? 1 : 2;
                    assertThat(testCase.expectedRamValues()).containsEntry(16, expectedPath);
                });
    }

    @Test
    @DisplayName("Each call module declares the requested function for the compiler's link checks")
    void declaresCallTargets() {
        // Arrange
        List<VmModule> testModules = service.selectScenarios("call {} {}").stream()
                .map(MappingScenario::module)
                .toList();

        // Act
        List<VmInstruction> firstInstructions = testModules.stream()
                .map(testModule -> testModule.instructions().getFirst())
                .toList();

        // Assert
        assertThat(firstInstructions)
                .contains(new VmInstruction.Call("Main.compute", 0), new VmInstruction.Call("Helper.run", 3));
        assertThat(testModules).allSatisfy(testModule -> {
            VmInstruction.Call call =
                    (VmInstruction.Call) testModule.instructions().getFirst();
            VmInstruction declaration = new VmInstruction.Function(call.functionName(), 0);
            assertThat(testModule.instructions()).contains(declaration);
        });
    }
}
