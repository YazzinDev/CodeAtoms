package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import dev.yazzin.backend.nand2tetris.domain.compiler.hack.VmHackMappingCatalog;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.*;
import dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario.MappingScenario;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackTextRenderingService;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Builds isolated mapping programs and compares their CPU results with the supplied test cases. */
@RequiredArgsConstructor
public final class VmHackMappingValidationProgramService {
    private static final int FIRST_RAM_VARIABLE_ADDRESS = 16;

    @NonNull
    private final MappingScenarioService mappingScenarioService;

    @NonNull
    private final BranchMappingProgramService branchMappingProgramService;

    @NonNull
    private final FunctionMappingProgramService functionMappingProgramService;

    /** Validates the submitted template and selects its test programs and RAM cases. */
    public List<MappingScenario> selectScenarios(VmHackMapping mapping) {
        // Limit how much user code a validation request compiles.
        if (mapping.hack().size() > 1024
                || mapping.hack().stream().mapToLong(String::length).sum() > 65536) {
            throw new InvalidVmHackMappingException("The mapping exceeds 1024 lines or 65536 characters.");
        }

        String patternKey = VmHackMappingCatalog.validatedPatternKey(mapping);
        return mappingScenarioService.selectScenarios(patternKey);
    }

    /** Builds a Hack test program and marks the CPU entry after its allocation prefix. */
    public PreparedMappingTestProgram prepareExecutionProgram(
            MappingScenario scenario, RenderedHackProgram mappingProgram) {
        VmModule testModule = scenario.module();
        VmInstruction testInstruction = testModule.instructions().getFirst();
        List<HackInstruction.Address> allocationPrefix =
                createAllocationPrefix(scenario.staticSymbols(), testInstruction);
        int entryProgramCounter = allocationPrefix.size();
        List<HackInstruction> instructions = new ArrayList<>(allocationPrefix);

        // Branch and function programs check execution paths alongside the mapping's RAM effect.
        List<HackInstruction> mappingInstructions = mappingProgram.instructions();
        List<HackInstruction> testInstructions = switch (testInstruction) {
            case VmInstruction.Label label ->
                branchMappingProgramService.createExecutionInstructions(testModule, mappingInstructions);
            case VmInstruction.Goto jump ->
                branchMappingProgramService.createExecutionInstructions(testModule, mappingInstructions);
            case VmInstruction.IfGoto jump ->
                branchMappingProgramService.createExecutionInstructions(testModule, mappingInstructions);
            case VmInstruction.Function function ->
                functionMappingProgramService.createExecutionInstructions(testModule, mappingInstructions);
            case VmInstruction.Call call ->
                functionMappingProgramService.createExecutionInstructions(testModule, mappingInstructions);
            case VmInstruction.Return ignored ->
                functionMappingProgramService.createExecutionInstructions(testModule, mappingInstructions);
            default -> mappingInstructions;
        };
        instructions.addAll(testInstructions);

        // Even a template containing only labels needs a ROM word for the emulator to load.
        HackInstruction stoppingInstruction = new HackInstruction.Address("0");
        instructions.add(stoppingInstruction);
        HackTextRenderingService hackTextRenderingService = new HackTextRenderingService();
        RenderedHackProgram executionProgram =
                hackTextRenderingService.render(instructions, false, CompilationObserver.NONE);
        PreparedMappingTestProgram preparedTestProgram =
                new PreparedMappingTestProgram(executionProgram, entryProgramCounter);
        return preparedTestProgram;
    }

    /** Builds the address instructions that reserve RAM during assembly and precede CPU execution. */
    private List<HackInstruction.Address> createAllocationPrefix(
            List<String> staticSymbols, VmInstruction testInstruction) {
        // Reserve static cells in the order used by the RAM cases.
        List<HackInstruction.Address> allocationPrefix = new ArrayList<>();
        for (String staticSymbol : staticSymbols) {
            allocationPrefix.add(new HackInstruction.Address(staticSymbol));
        }

        // An undeclared entry symbol becomes a RAM variable. Keep its address below the CPU entry.
        String entrySymbol = switch (testInstruction) {
            case VmInstruction.Label label -> label.name();
            case VmInstruction.Function function -> function.functionName();
            default -> null;
        };
        if (entrySymbol != null) {
            int unresolvedEntryAddress = FIRST_RAM_VARIABLE_ADDRESS + allocationPrefix.size();
            allocationPrefix.add(new HackInstruction.Address(entrySymbol));
            while (allocationPrefix.size() <= unresolvedEntryAddress) {
                allocationPrefix.add(new HackInstruction.Address("0"));
            }
        }
        return allocationPrefix;
    }

    /** Creates RAM test cases and combines them with the compiled program in a test suite. */
    public CompiledMappingTestSuite createCompiledTestSuite(
            MappingScenario scenario, RenderedBinaryProgram binaryProgram, int entryProgramCounter) {
        List<String> staticSymbols = scenario.staticSymbols();
        Map<String, Integer> variableAddresses = binaryProgram.variableAddresses();
        Map<String, Integer> labelAddresses = binaryProgram.labelAddresses();
        Set<String> allocatedVariableNames = variableAddresses.keySet();
        if (!allocatedVariableNames.containsAll(staticSymbols)) {
            throw new InvalidVmHackMappingException("Static test symbols must refer to RAM variables, not ROM labels.");
        }

        // Resolve the stored address references against the assembled program.
        List<MappingTestCase> testCases =
                mappingScenarioService.resolveRamCases(scenario, variableAddresses, labelAddresses);
        CompiledMappingTestSuite testSuite =
                new CompiledMappingTestSuite(binaryProgram, entryProgramCounter, testCases);
        return testSuite;
    }

    /** Returns all passing cases on success or the first failed case on failure. */
    public MappingValidationResult compareResults(
            String vmPattern, List<CompiledMappingTestSuite> testSuites, List<CpuExecutionResult> executions) {
        Iterator<CpuExecutionResult> remainingExecutions = executions.iterator();
        List<MappingCaseResult> caseResults = new ArrayList<>();
        for (CompiledMappingTestSuite testSuite : testSuites) {
            List<MappingCaseResult> suiteResults = compareSuiteResults(testSuite, remainingExecutions);
            MappingCaseResult lastCase = suiteResults.getLast();
            if (!lastCase.passed()) {
                return new MappingValidationResult(vmPattern, false, List.of(lastCase));
            }
            caseResults.addAll(suiteResults);
        }

        if (remainingExecutions.hasNext()) {
            throw new IllegalStateException("CPU returned results for unknown mapping cases");
        }
        return new MappingValidationResult(vmPattern, true, caseResults);
    }

    /** Compares a program's cases in order through its first failure. */
    private List<MappingCaseResult> compareSuiteResults(
            CompiledMappingTestSuite testSuite, Iterator<CpuExecutionResult> remainingExecutions) {
        int expectedProgramCounter = testSuite.program().instructions().size() - 1;
        List<MappingCaseResult> caseResults = new ArrayList<>();
        for (MappingTestCase testCase : testSuite.cases()) {
            if (!remainingExecutions.hasNext()) {
                throw new IllegalStateException("CPU returned too few mapping case results");
            }
            CpuExecutionResult executionResult = remainingExecutions.next();
            MappingCaseResult caseResult = compareTestCase(testCase, executionResult, expectedProgramCounter);
            caseResults.add(caseResult);
            if (!caseResult.passed()) {
                break;
            }
        }
        List<MappingCaseResult> caseResultSnapshot = List.copyOf(caseResults);
        return caseResultSnapshot;
    }

    /** Determines one case's outcome from its RAM comparisons and the CPU stopping position. */
    private MappingCaseResult compareTestCase(
            MappingTestCase testCase, CpuExecutionResult execution, int expectedProgramCounter) {
        // Matching RAM alone is insufficient if execution stops before or beyond the expected exit.
        boolean reachedExpectedExit = execution.stopReason() == CpuExecutionResult.StopReason.COMPLETED
                && execution.programCounter() == expectedProgramCounter;
        List<RamValueCheck> ramChecks = reachedExpectedExit ? compareRamValues(testCase, execution) : List.of();
        boolean passed =
                reachedExpectedExit && ramChecks.stream().noneMatch(check -> Boolean.FALSE.equals(check.passed()));
        MappingCaseResult caseResult = new MappingCaseResult(
                testCase.name(),
                passed,
                execution.stopReason(),
                expectedProgramCounter,
                execution.programCounter(),
                execution.executedCycles(),
                ramChecks);
        return caseResult;
    }

    /** Compares RAM in address order and returns only the first mismatch when one occurs. */
    private List<RamValueCheck> compareRamValues(MappingTestCase testCase, CpuExecutionResult execution) {
        // Include every prepared cell so the report also shows operands without a required final value.
        List<Integer> preparedAddresses =
                testCase.initialRamValues().keySet().stream().sorted().toList();
        List<RamValueCheck> ramChecks = new ArrayList<>();
        for (int address : preparedAddresses) {
            int initialValue = testCase.initialRamValues().get(address);
            Integer expectedValue = testCase.expectedRamValues().get(address);
            Integer actualValue = execution.ramValues().get(address);
            if (actualValue == null) {
                throw new IllegalStateException("CPU did not report RAM address " + address);
            }
            Boolean passed = expectedValue == null ? null : actualValue.equals(expectedValue);
            RamValueCheck ramCheck = new RamValueCheck(address, initialValue, expectedValue, actualValue, passed);
            if (Boolean.FALSE.equals(passed)) {
                return List.of(ramCheck);
            }
            ramChecks.add(ramCheck);
        }
        List<RamValueCheck> ramCheckSnapshot = List.copyOf(ramChecks);
        return ramCheckSnapshot;
    }
}
