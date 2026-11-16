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
        List<MappingCaseResult> caseResults = new ArrayList<>();
        for (int caseIndex = 0; caseIndex < testCases.size(); caseIndex++) {
            MappingTestCase testCase = testCases.get(caseIndex);
            CpuExecutionResult execution = executions.get(caseIndex);
            // Include every prepared cell so the report also shows operands without a required final value.
            List<RamValueCheck> ramChecks = testCase.initialRamValues().keySet().stream()
                    .sorted()
                    .map(address -> new RamValueCheck(
                            address,
                            testCase.initialRamValues().get(address),
                            testCase.expectedRamValues().get(address),
                            execution.ramValues().get(address)))
                    .toList();
            caseResults.add(new MappingCaseResult(
                    testCase.name(),
                    execution.stopReason(),
                    expectedProgramCounter,
                    execution.programCounter(),
                    execution.executedCycles(),
                    ramChecks));
        }
        return new MappingValidationResult(vmPattern, caseResults);
    }
}
