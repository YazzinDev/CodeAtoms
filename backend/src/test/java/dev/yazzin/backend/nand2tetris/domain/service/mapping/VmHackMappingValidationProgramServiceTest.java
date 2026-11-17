package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.nand2tetris.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmArithmeticCommand;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryTextRenderingService;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Isolated mapping programs and machine-state comparisons")
class VmHackMappingValidationProgramServiceTest {
    private final MappingRamPreparationService mappingRamPreparationService = new MappingRamPreparationService();
    private final ArithmeticMappingTestCaseService arithmeticMappingTestCaseService =
            new ArithmeticMappingTestCaseService(mappingRamPreparationService);
    private final MemoryMappingTestCaseService memoryMappingTestCaseService =
            new MemoryMappingTestCaseService(mappingRamPreparationService);
    private final BranchMappingTestCaseService branchMappingTestCaseService =
            new BranchMappingTestCaseService(mappingRamPreparationService);
    private final FunctionMappingTestCaseService functionMappingTestCaseService =
            new FunctionMappingTestCaseService(mappingRamPreparationService);
    private final FunctionMappingProgramService functionMappingProgramService = new FunctionMappingProgramService();
    private final VmHackMappingValidationProgramService service = new VmHackMappingValidationProgramService(
            arithmeticMappingTestCaseService,
            memoryMappingTestCaseService,
            branchMappingTestCaseService,
            functionMappingTestCaseService,
            functionMappingProgramService);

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
        RenderedVmModule testProgram = service.createTestPrograms(mapping).getFirst();
        CompiledMappingTestSuite testSuite = service.createCompiledTestSuite(testProgram, binaryProgram(2));

        // Assert
        assertThat(testProgram.module().instructions()).containsExactly(new VmInstruction.Arithmetic(command));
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
        MappingValidationResult result =
                service.compareResults("add", List.of(compiledSuite(List.of(testCase), 10)), List.of(execution));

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
        MappingValidationResult result =
                service.compareResults("add", List.of(compiledSuite(List.of(testCase), 10)), List.of(execution));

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
    @CsvSource({"CYCLE_LIMIT_EXCEEDED, 0", "INVALID_PC, 10", "PROGRAM_ERROR, 3", "COMPLETED, 8"})
    @DisplayName("Matching RAM cannot pass without completion at the expected exit")
    void rejectsIncorrectExecutionEnd(CpuExecutionResult.StopReason stopReason, int actualProgramCounter) {
        // Arrange
        MappingTestCase testCase = new MappingTestCase("addition", Map.of(0, 258), Map.of(0, 257));
        CpuExecutionResult execution = new CpuExecutionResult(stopReason, actualProgramCounter, 10000, Map.of(0, 257));

        // Act
        MappingValidationResult result =
                service.compareResults("add", List.of(compiledSuite(List.of(testCase), 10)), List.of(execution));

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
                "add",
                List.of(compiledSuite(List.of(firstCase, secondCase), 10)),
                List.of(firstExecution, secondExecution));

        // Assert
        assertThat(result.passed()).isFalse();
        assertThat(result.cases()).extracting(MappingCaseResult::passed).containsExactly(true, false);
    }

    @Test
    @DisplayName("Unknown VM commands are rejected before creating test programs")
    void rejectsUnknownVmCommands() {
        // Arrange
        VmHackMapping mapping = new VmHackMapping("unknown", List.of("@0"));

        // Act
        // Assert
        assertThatThrownBy(() -> service.createTestPrograms(mapping)).isInstanceOf(InvalidVmHackMappingException.class);
    }

    @Test
    @DisplayName("Each execution is compared with its own program's exit and RAM expectations")
    void comparesDifferentProgramExits() {
        // Arrange
        MappingTestCase firstCase = new MappingTestCase("first", Map.of(0, 256), Map.of(0, 257));
        MappingTestCase secondCase = new MappingTestCase("second", Map.of(0, 400), Map.of(0, 401));
        List<CompiledMappingTestSuite> suites =
                List.of(compiledSuite(List.of(firstCase), 10), compiledSuite(List.of(secondCase), 15));
        List<CpuExecutionResult> executions = List.of(
                new CpuExecutionResult(CpuExecutionResult.StopReason.COMPLETED, 9, 9, Map.of(0, 257)),
                new CpuExecutionResult(CpuExecutionResult.StopReason.COMPLETED, 14, 14, Map.of(0, 401)));

        // Act
        MappingValidationResult result = service.compareResults("push constant {value}", suites, executions);

        // Assert
        assertThat(result.passed()).isTrue();
        assertThat(result.cases())
                .extracting(MappingCaseResult::expectedProgramCounter)
                .containsExactly(9, 14);
        assertThat(result.cases()).extracting(MappingCaseResult::name).containsExactly("first", "second");
    }

    @ParameterizedTest
    @CsvSource({"' push   local {offset} ', 3", "'push pointer 1', 1", "'pop static {slot}', 3"})
    @DisplayName("Memory variant selection accepts whitespace and user-chosen parameter names")
    void selectsMemoryVariants(String pattern, int expectedPrograms) {
        // Arrange
        VmHackMapping mapping = new VmHackMapping(pattern, List.of("@0"));

        // Act
        List<RenderedVmModule> programs = service.createTestPrograms(mapping);

        // Assert
        assertThat(programs).hasSize(expectedPrograms);
    }

    @Test
    @DisplayName("Static programs use distinct target addresses and start after their allocation references")
    void allocatesDistinctStaticTargets() {
        // Arrange
        VmHackMapping mapping = new VmHackMapping("push static {index}", List.of("@0"));
        HackInstruction inertInstruction = new HackInstruction.Address("0");
        RenderedHackProgram mappingProgram = new RenderedHackProgram(List.of(inertInstruction), "@0", false);
        BinaryCompiler binaryCompiler = new BinaryCompiler();
        BinaryTextRenderingService binaryTextRenderingService = new BinaryTextRenderingService();
        BinaryCompilerService binaryCompilerService =
                new BinaryCompilerService(binaryCompiler, binaryTextRenderingService);
        List<RenderedVmModule> testPrograms = service.createTestPrograms(mapping);

        // Act
        List<CompiledMappingTestSuite> testSuites = new ArrayList<>();
        for (RenderedVmModule testProgram : testPrograms) {
            RenderedHackProgram executionProgram = service.prepareExecutionProgram(testProgram, mappingProgram);
            BinaryCompilationResult.Success compilationResult = (BinaryCompilationResult.Success)
                    binaryCompilerService.compile(executionProgram, CompilationObserver.NONE);
            RenderedBinaryProgram binaryProgram = compilationResult.binaryProgram();
            CompiledMappingTestSuite testSuite = service.createCompiledTestSuite(testProgram, binaryProgram);
            testSuites.add(testSuite);
        }

        // Assert
        assertThat(testSuites).hasSize(3).allSatisfy(testSuite -> {
            assertThat(testSuite.entryProgramCounter()).isEqualTo(7);
            assertThat(testSuite.program().variableAddresses())
                    .containsEntry("Main.0", 17)
                    .containsEntry("Main.3", 19)
                    .containsEntry("Helper.0", 20);
        });
        assertThat(testSuites.get(0).cases().getFirst().initialRamValues()).containsEntry(17, 123);
        assertThat(testSuites.get(1).cases().getFirst().initialRamValues()).containsEntry(19, 123);
        assertThat(testSuites.get(2).cases().getFirst().initialRamValues()).containsEntry(20, 123);
    }

    @ParameterizedTest
    @CsvSource({"pop constant {value}", "push pointer 2", "push local 3"})
    @DisplayName("Invalid memory patterns fail before test programs are selected")
    void rejectsInvalidMemoryPatterns(String pattern) {
        // Arrange
        VmHackMapping mapping = new VmHackMapping(pattern, List.of("@0"));

        // Act
        // Assert
        assertThatThrownBy(() -> service.createTestPrograms(mapping)).isInstanceOf(InvalidVmHackMappingException.class);
    }

    /** Supplies a program length for comparison tests without depending on any mapping solution. */
    private RenderedBinaryProgram binaryProgram(int instructionCount) {
        RenderedBinaryProgram binaryProgram = new RenderedBinaryProgram(
                Collections.nCopies(instructionCount, new BinaryInstruction(0)), "", Map.of(), Map.of());
        return binaryProgram;
    }

    /** Groups RAM cases with the exit address implied by the compiled program length. */
    private CompiledMappingTestSuite compiledSuite(List<MappingTestCase> cases, int instructionCount) {
        CompiledMappingTestSuite testSuite = new CompiledMappingTestSuite(binaryProgram(instructionCount), 0, cases);
        return testSuite;
    }
}
