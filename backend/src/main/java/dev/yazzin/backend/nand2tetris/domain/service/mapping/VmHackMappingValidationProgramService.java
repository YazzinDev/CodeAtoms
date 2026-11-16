package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import java.util.ArrayList;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Builds isolated mapping programs and compares their CPU results with the supplied test cases. */
@RequiredArgsConstructor
public final class VmHackMappingValidationProgramService {
    @NonNull
    private final ArithmeticMappingTestCaseService arithmeticMappingTestCaseService;

    /** Selects the VM instruction and its RAM cases, rejecting unsupported commands and oversized templates. */
    public MappingTestSuite createTestSuite(VmHackMapping mapping) {
        // Limit how much user code a validation request compiles.
        if (mapping.hack().size() > 1024
                || mapping.hack().stream().mapToLong(String::length).sum() > 65536) {
            throw new InvalidVmHackMappingException("The mapping exceeds 1024 lines or 65536 characters.");
        }

        // Select the instruction together with its cases so compilation and expectations use the same command.
        String vmPattern = mapping.vm().strip();
        return switch (vmPattern) {
            case "add" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.ADD),
                        arithmeticMappingTestCaseService.createAdditionCases());
            case "sub" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.SUB),
                        arithmeticMappingTestCaseService.createSubtractionCases());
            case "and" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.AND),
                        arithmeticMappingTestCaseService.createBitwiseAndCases());
            case "or" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.OR),
                        arithmeticMappingTestCaseService.createBitwiseOrCases());
            case "neg" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.NEG),
                        arithmeticMappingTestCaseService.createNegationCases());
            case "not" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.NOT),
                        arithmeticMappingTestCaseService.createBitwiseNotCases());
            case "eq" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.EQ),
                        arithmeticMappingTestCaseService.createEqualityCases());
            case "lt" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.LT),
                        arithmeticMappingTestCaseService.createLessThanCases());
            case "gt" ->
                createInstructionTestSuite(
                        new VmInstruction.Arithmetic(VmArithmeticCommand.GT),
                        arithmeticMappingTestCaseService.createGreaterThanCases());
            default ->
                throw new InvalidVmHackMappingException(
                        "No semantic test cases are defined for VM pattern: " + vmPattern);
        };
    }

    /** Wraps one VM instruction in a program whose machine state is supplied directly by the test cases. */
    private MappingTestSuite createInstructionTestSuite(VmInstruction vmInstruction, List<MappingTestCase> testCases) {
        VmModule module = new VmModule("MappingValidation", List.of(vmInstruction));
        RenderedVmModule vmModule = new RenderedVmModule(module, new VmTextRenderingService().render(module));
        return new MappingTestSuite(vmModule, testCases);
    }

    /** Adds a final instruction so the CPU can stop at a known ROM address before executing it. */
    public RenderedHackProgram appendExecutionBoundary(RenderedHackProgram mappingProgram) {
        List<HackInstruction> instructions = new ArrayList<>(mappingProgram.instructions());
        // Even a template containing only labels needs a ROM word for the emulator to load.
        instructions.add(new HackInstruction.Address("0"));
        return new HackTextRenderingService().render(instructions, false, CompilationObserver.NONE);
    }

    /** Pairs each CPU execution with its test case and returns RAM comparisons and completion details. */
    public MappingValidationResult compareResults(
            String vmPattern,
            List<MappingTestCase> testCases,
            List<CpuExecutionResult> executions,
            int expectedProgramCounter) {
        if (executions.size() != testCases.size()) {
            throw new IllegalStateException("CPU result count does not match the mapping cases");
        }

        // Compare each CPU execution with the RAM and completion requirements of its case.
        List<MappingCaseResult> caseResults = new ArrayList<>();
        for (int caseIndex = 0; caseIndex < testCases.size(); caseIndex++) {
            MappingTestCase testCase = testCases.get(caseIndex);
            CpuExecutionResult execution = executions.get(caseIndex);
            MappingCaseResult caseResult = compareTestCase(testCase, execution, expectedProgramCounter);
            caseResults.add(caseResult);
        }

        // A mapping passes only when every executed case passes.
        boolean passed = caseResults.stream().allMatch(MappingCaseResult::passed);
        return new MappingValidationResult(vmPattern, passed, caseResults);
    }

    /** Determines one case's outcome from its RAM comparisons and the CPU stopping position. */
    private MappingCaseResult compareTestCase(
            MappingTestCase testCase, CpuExecutionResult execution, int expectedProgramCounter) {
        List<RamValueCheck> ramChecks = compareRamValues(testCase, execution);

        // Matching RAM alone is insufficient if execution stops before or beyond the expected exit.
        boolean reachedExpectedExit = execution.stopReason() == CpuExecutionResult.StopReason.COMPLETED
                && execution.programCounter() == expectedProgramCounter;
        boolean passed = reachedExpectedExit
                && ramChecks.stream()
                        .filter(check -> check.expectedValue() != null)
                        .allMatch(RamValueCheck::passed);
        return new MappingCaseResult(
                testCase.name(),
                passed,
                execution.stopReason(),
                expectedProgramCounter,
                execution.programCounter(),
                execution.executedCycles(),
                ramChecks);
    }

    /** Compares every prepared RAM cell and leaves its outcome null when no final value is required. */
    private List<RamValueCheck> compareRamValues(MappingTestCase testCase, CpuExecutionResult execution) {
        // Include every prepared cell so the report also shows operands without a required final value.
        List<Integer> preparedAddresses =
                testCase.initialRamValues().keySet().stream().sorted().toList();
        List<RamValueCheck> ramChecks = new ArrayList<>();
        for (int address : preparedAddresses) {
            int initialValue = testCase.initialRamValues().get(address);
            Integer expectedValue = testCase.expectedRamValues().get(address);
            int actualValue = execution.ramValues().get(address);
            Boolean passed = expectedValue == null ? null : actualValue == expectedValue;
            ramChecks.add(new RamValueCheck(address, initialValue, expectedValue, actualValue, passed));
        }
        return List.copyOf(ramChecks);
    }
}
