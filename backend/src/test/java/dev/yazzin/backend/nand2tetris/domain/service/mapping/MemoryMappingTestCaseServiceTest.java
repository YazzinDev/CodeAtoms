package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.mapping.MappingTestCase;
import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Push and pop RAM cases")
class MemoryMappingTestCaseServiceTest {
    private static final String PRIMARY_MODULE_NAME = "Main";
    private static final String SECONDARY_MODULE_NAME = "Helper";
    private final MappingRamPreparationService mappingRamPreparationService = new MappingRamPreparationService();
    private final MemoryMappingTestCaseService memoryMappingTestCaseService =
            new MemoryMappingTestCaseService(mappingRamPreparationService);
    private final Map<String, Integer> staticVariableAddresses = Map.of(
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

    @Test
    @DisplayName("Static programs reserve the same symbols in the same order for different targets")
    void reservesSharedStaticSymbols() {
        // Arrange
        VmInstruction mainPush = new VmInstruction.Push(VmSegment.STATIC, 0);
        VmInstruction mainPop = new VmInstruction.Pop(VmSegment.STATIC, 3);
        VmInstruction helperPush = new VmInstruction.Push(VmSegment.STATIC, 3);
        VmModule mainPushModule = new VmModule(PRIMARY_MODULE_NAME, List.of(mainPush));
        VmModule mainPopModule = new VmModule(PRIMARY_MODULE_NAME, List.of(mainPop));
        VmModule helperPushModule = new VmModule(SECONDARY_MODULE_NAME, List.of(helperPush));

        // Act
        List<String> mainPushSymbols = memoryMappingTestCaseService.staticFixtureSymbols(mainPushModule);
        List<String> mainPopSymbols = memoryMappingTestCaseService.staticFixtureSymbols(mainPopModule);
        List<String> helperPushSymbols = memoryMappingTestCaseService.staticFixtureSymbols(helperPushModule);

        // Assert
        assertThat(mainPushSymbols)
                .containsExactly(
                        "Validation.padding", "Main.0", "Main.1", "Main.3", "Helper.0", "Helper.1", "Helper.3");
        assertThat(mainPopSymbols).isEqualTo(mainPushSymbols);
        assertThat(helperPushSymbols).isEqualTo(mainPushSymbols);
    }

    @Test
    @DisplayName("Non-static commands need no static allocation references")
    void omitsStaticSymbolsForOtherCommands() {
        // Arrange
        List<VmInstruction> testInstructions = List.of(
                new VmInstruction.Push(VmSegment.LOCAL, 0),
                new VmInstruction.Pop(VmSegment.LOCAL, 0),
                new VmInstruction.Arithmetic(VmArithmeticCommand.ADD));

        // Act
        List<List<String>> staticSymbolLists = testInstructions.stream()
                .map(instruction -> new VmModule(PRIMARY_MODULE_NAME, List.of(instruction)))
                .map(memoryMappingTestCaseService::staticFixtureSymbols)
                .toList();

        // Assert
        assertThat(staticSymbolLists).allSatisfy(symbols -> assertThat(symbols).isEmpty());
    }

    @ParameterizedTest
    @CsvSource({
        "push constant {}, 3, 2", "push local {}, 3, 10", "push argument {}, 3, 10",
        "push this {}, 3, 10", "push that {}, 3, 10", "push temp {}, 3, 10",
        "push pointer 0, 1, 4", "push pointer 1, 1, 4", "push static {}, 3, 10",
        "pop local {}, 3, 10", "pop argument {}, 3, 10", "pop this {}, 3, 10",
        "pop that {}, 3, 10", "pop temp {}, 3, 10", "pop pointer 0, 1, 4",
        "pop pointer 1, 1, 4", "pop static {}, 3, 10"
    })
    @DisplayName("Every memory variant has independent named cases for both stack positions")
    void definesMemoryPrograms(String vmPattern, int programCount, int casesPerProgram) {
        // Arrange
        List<VmModule> testModules = memoryMappingTestCaseService.createTestModules(vmPattern);

        // Act
        List<MappingTestCase> testCases = testModules.stream()
                .flatMap(module ->
                        memoryMappingTestCaseService.createTestCases(module, staticVariableAddresses).stream())
                .toList();

        // Assert
        assertThat(testModules).hasSize(programCount);
        assertThat(testCases).hasSize(programCount * casesPerProgram);
        assertThat(testCases).extracting(MappingTestCase::name).doesNotHaveDuplicates();
        assertThat(testCases)
                .extracting(testCase -> testCase.initialRamValues().get(0))
                .contains(256, 400);
        assertThat(testCases).allSatisfy(testCase -> {
            assertThat(testCase.expectedRamValues()).doesNotContainKeys(13, 14, 15);
            assertThat(testCase.initialRamValues().keySet())
                    .containsAll(testCase.expectedRamValues().keySet());
        });
    }

    @ParameterizedTest
    @CsvSource({
        "LOCAL, 2, 1002, 123", "ARGUMENT, 2, 1202, 123", "THIS, 2, 3002, 123", "THAT, 2, 4002, 123",
        "TEMP, 3, 8, 123", "POINTER, 0, 3, 3000", "POINTER, 1, 4, 4000", "STATIC, 3, 29, 123"
    })
    @DisplayName("Push prepares its source and writes the value to the free stack cell")
    void preparesPushRam(VmSegment memorySegment, int segmentIndex, int sourceAddress, int operandValue) {
        // Arrange
        VmInstruction pushInstruction = new VmInstruction.Push(memorySegment, segmentIndex);
        VmModule testModule = new VmModule(PRIMARY_MODULE_NAME, List.of(pushInstruction));

        // Act
        List<MappingTestCase> testCases =
                memoryMappingTestCaseService.createTestCases(testModule, staticVariableAddresses);
        MappingTestCase testCase = testCases.getFirst();

        // Assert
        assertThat(testCase.initialRamValues()).containsEntry(0, 256).containsEntry(sourceAddress, operandValue);
        assertThat(testCase.expectedRamValues())
                .containsEntry(0, 257)
                .containsEntry(256, operandValue)
                .containsEntry(sourceAddress, operandValue);
        assertPreservedRam(testCase, List.of(0, 256));
    }

    @Test
    @DisplayName("Push constant writes its literal value without changing segment storage")
    void preparesConstantPushRam() {
        // Arrange
        VmInstruction pushInstruction = new VmInstruction.Push(VmSegment.CONSTANT, 7);
        VmModule testModule = new VmModule(PRIMARY_MODULE_NAME, List.of(pushInstruction));

        // Act
        List<MappingTestCase> testCases = memoryMappingTestCaseService.createTestCases(testModule, Map.of());
        MappingTestCase testCase = testCases.getFirst();

        // Assert
        assertThat(testCase.initialRamValues()).containsEntry(0, 256).containsEntry(256, 55);
        assertThat(testCase.expectedRamValues()).containsEntry(0, 257).containsEntry(256, 7);
        assertPreservedRam(testCase, List.of(0, 256));
    }

    @ParameterizedTest
    @CsvSource({
        "LOCAL, 2, 1002, 123", "ARGUMENT, 2, 1202, 123", "THIS, 2, 3002, 123", "THAT, 2, 4002, 123",
        "TEMP, 3, 8, 123", "POINTER, 0, 3, 3000", "POINTER, 1, 4, 4000", "STATIC, 3, 29, 123"
    })
    @DisplayName("Pop prepares the stack value and requires a write to its destination")
    void preparesPopRam(VmSegment memorySegment, int segmentIndex, int destinationAddress, int operandValue) {
        // Arrange
        VmInstruction popInstruction = new VmInstruction.Pop(memorySegment, segmentIndex);
        VmModule testModule = new VmModule(PRIMARY_MODULE_NAME, List.of(popInstruction));

        // Act
        List<MappingTestCase> testCases =
                memoryMappingTestCaseService.createTestCases(testModule, staticVariableAddresses);
        MappingTestCase testCase = testCases.getFirst();

        // Assert
        assertThat(testCase.initialRamValues()).containsEntry(0, 256).containsEntry(255, operandValue);
        assertThat(testCase.initialRamValues().get(destinationAddress)).isNotEqualTo(operandValue);
        assertThat(testCase.expectedRamValues())
                .containsEntry(0, 255)
                .containsEntry(destinationAddress, operandValue)
                .doesNotContainKey(255);
        assertPreservedRam(testCase, List.of(0, destinationAddress, 255));
    }

    @ParameterizedTest
    @CsvSource({"local, 1, 1000, 1800", "argument, 2, 1200, 2200", "this, 3, 3000, 7000", "that, 4, 4000, 8000"})
    @DisplayName("Every signed operand uses both layouts of each indirect segment")
    void variesSegmentBases(String segmentName, int pointerAddress, int lowerBaseAddress, int higherBaseAddress) {
        // Arrange
        List<VmModule> testModules = memoryMappingTestCaseService.createTestModules("push " + segmentName + " {}");

        // Act
        List<MappingTestCase> testCases = testModules.stream()
                .flatMap(module -> memoryMappingTestCaseService.createTestCases(module, Map.of()).stream())
                .toList();

        // Assert
        assertThat(testModules)
                .extracting(
                        module -> ((VmInstruction.Push) module.instructions().getFirst()).index())
                .containsExactly(0, 2, 7);
        assertThat(testCases)
                .filteredOn(testCase -> testCase.initialRamValues().get(0) == 256)
                .allSatisfy(testCase ->
                        assertThat(testCase.initialRamValues()).containsEntry(pointerAddress, lowerBaseAddress))
                .extracting(testCase -> testCase.expectedRamValues().get(256))
                .contains(123, -7, 0, -32768, 32767);
        assertThat(testCases)
                .filteredOn(testCase -> testCase.initialRamValues().get(0) == 400)
                .allSatisfy(testCase ->
                        assertThat(testCase.initialRamValues()).containsEntry(pointerAddress, higherBaseAddress))
                .extracting(testCase -> testCase.expectedRamValues().get(400))
                .contains(123, -7, 0, -32768, 32767);
    }

    @Test
    @DisplayName("Indirect segment cases prepare cells around indices above seven")
    void preparesCellsAroundLargerSegmentIndex() {
        // Arrange
        VmInstruction pushInstruction = new VmInstruction.Push(VmSegment.LOCAL, 10);
        VmModule testModule = new VmModule(PRIMARY_MODULE_NAME, List.of(pushInstruction));

        // Act
        List<MappingTestCase> testCases = memoryMappingTestCaseService.createTestCases(testModule, Map.of());

        // Assert
        assertThat(testCases.getFirst().initialRamValues()).containsKeys(1009, 1010, 1011);
    }

    @ParameterizedTest
    @CsvSource({"push constant {}, 0, 7, 32767", "push temp {}, 0, 3, 7", "pop temp {}, 0, 3, 7"})
    @DisplayName("Constants and temp indices include both ends of their supported range")
    void coversSegmentBounds(String vmPattern, int firstIndex, int middleIndex, int lastIndex) {
        // Arrange
        boolean isPush = vmPattern.startsWith("push");

        // Act
        List<VmModule> testModules = memoryMappingTestCaseService.createTestModules(vmPattern);

        // Assert
        assertThat(testModules)
                .extracting(module -> isPush
                        ? ((VmInstruction.Push) module.instructions().getFirst()).index()
                        : ((VmInstruction.Pop) module.instructions().getFirst()).index())
                .containsExactly(firstIndex, middleIndex, lastIndex);
    }

    /** Checks exact preservation expectations outside scratch registers and the listed changed or released cells. */
    private void assertPreservedRam(MappingTestCase testCase, List<Integer> changedOrReleasedAddresses) {
        Map<Integer, Integer> preservedRamValues = new LinkedHashMap<>(testCase.initialRamValues());
        preservedRamValues.keySet().removeAll(List.of(13, 14, 15));
        preservedRamValues.keySet().removeAll(changedOrReleasedAddresses);
        assertThat(testCase.expectedRamValues()).containsAllEntriesOf(preservedRamValues);
    }
}
