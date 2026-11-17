package dev.yazzin.backend.nand2tetris.domain.service.mapping;

import dev.yazzin.backend.nand2tetris.domain.compiler.hack.VmHackMappingCatalog;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.binary.RenderedBinaryProgram;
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
import java.util.Map;
import java.util.Set;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Builds isolated mapping programs and compares their CPU results with the supplied test cases. */
@RequiredArgsConstructor
public final class VmHackMappingValidationProgramService {
    @NonNull
    private final ArithmeticMappingTestCaseService arithmeticMappingTestCaseService;

    @NonNull
    private final MemoryMappingTestCaseService memoryMappingTestCaseService;

    @NonNull
    private final BranchMappingTestCaseService branchMappingTestCaseService;

    @NonNull
    private final FunctionMappingTestCaseService functionMappingTestCaseService;

    @NonNull
    private final FunctionMappingProgramService functionMappingProgramService;

    /** Validates the submitted template and selects concrete VM programs for its supported command variant. */
    public List<RenderedVmModule> createTestPrograms(VmHackMapping mapping) {
        // Limit how much user code a validation request compiles.
        if (mapping.hack().size() > 1024
                || mapping.hack().stream().mapToLong(String::length).sum() > 65536) {
            throw new InvalidVmHackMappingException("The mapping exceeds 1024 lines or 65536 characters.");
        }

        String patternKey = VmHackMappingCatalog.validatedPatternKey(mapping);
        List<VmModule> testModules = createVmTestModulesForPattern(patternKey, mapping.vm());

        // Pair each test module with its rendered plain VM text for Hack compilation.
        VmTextRenderingService vmTextRenderingService = new VmTextRenderingService();
        List<RenderedVmModule> collectedTestModules = new ArrayList<>();
        for (VmModule testModule : testModules) {
            String vmText = vmTextRenderingService.render(testModule);
            RenderedVmModule renderedTestModule = new RenderedVmModule(testModule, vmText);
            collectedTestModules.add(renderedTestModule);
        }
        List<RenderedVmModule> renderedTestModules = List.copyOf(collectedTestModules);
        return renderedTestModules;
    }

    /** Delegates module creation to the test case service that supports the validated pattern. */
    private List<VmModule> createVmTestModulesForPattern(String patternKey, String submittedPattern) {
        if (MemoryMappingTestCaseService.SUPPORTED_PATTERNS.contains(patternKey)) {
            List<VmModule> testModules = memoryMappingTestCaseService.createTestModules(patternKey);
            return testModules;
        }
        if (BranchMappingTestCaseService.SUPPORTED_PATTERNS.contains(patternKey)) {
            List<VmModule> testModules = branchMappingTestCaseService.createTestModules(patternKey);
            return testModules;
        }
        if (ArithmeticMappingTestCaseService.SUPPORTED_PATTERNS.contains(patternKey)) {
            List<VmModule> testModules = arithmeticMappingTestCaseService.createTestModules(patternKey);
            return testModules;
        }
        if (FunctionMappingTestCaseService.SUPPORTED_PATTERNS.contains(patternKey)) {
            List<VmModule> testModules = functionMappingTestCaseService.createTestModules(patternKey);
            return testModules;
        }
        throw new InvalidVmHackMappingException("No test cases are defined for VM pattern: " + submittedPattern);
    }

    /** Adds the command's test surroundings and a final instruction where CPU execution stops. */
    public RenderedHackProgram prepareExecutionProgram(RenderedVmModule vmModule, RenderedHackProgram mappingProgram) {
        // The CPU starts after these references. They only reserve distinct RAM cells during assembly.
        VmModule testModule = vmModule.module();
        List<String> staticSymbols = memoryMappingTestCaseService.staticFixtureSymbols(testModule);
        List<HackInstruction> instructions = new ArrayList<>();
        for (String staticSymbol : staticSymbols) {
            HackInstruction allocationReference = new HackInstruction.Address(staticSymbol);
            instructions.add(allocationReference);
        }

        // Branch and function programs check execution paths alongside the mapping's RAM effect.
        VmInstruction testInstruction = testModule.instructions().getFirst();
        List<HackInstruction> mappingInstructions = mappingProgram.instructions();
        List<HackInstruction> testInstructions = switch (testInstruction) {
            case VmInstruction.Label label ->
                branchMappingTestCaseService.createExecutionInstructions(testModule, mappingInstructions);
            case VmInstruction.Goto jump ->
                branchMappingTestCaseService.createExecutionInstructions(testModule, mappingInstructions);
            case VmInstruction.IfGoto jump ->
                branchMappingTestCaseService.createExecutionInstructions(testModule, mappingInstructions);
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
        return executionProgram;
    }

    /** Creates RAM test cases and combines them with the compiled program in a test suite. */
    public CompiledMappingTestSuite createCompiledTestSuite(
            RenderedVmModule vmModule, RenderedBinaryProgram binaryProgram) {
        VmModule testModule = vmModule.module();
        List<String> staticSymbols = memoryMappingTestCaseService.staticFixtureSymbols(testModule);
        Map<String, Integer> variableAddresses = binaryProgram.variableAddresses();
        Map<String, Integer> labelAddresses = binaryProgram.labelAddresses();
        Set<String> allocatedVariableNames = variableAddresses.keySet();
        if (!allocatedVariableNames.containsAll(staticSymbols)) {
            throw new InvalidVmHackMappingException("Static test symbols must refer to RAM variables, not ROM labels.");
        }

        // Use allocated RAM cells for static tests and resolved ROM labels for saved return addresses.
        VmInstruction testInstruction = testModule.instructions().getFirst();
        List<MappingTestCase> testCases = switch (testInstruction) {
            case VmInstruction.Arithmetic arithmetic -> createArithmeticCases(arithmetic.command());
            case VmInstruction.Push push -> memoryMappingTestCaseService.createTestCases(testModule, variableAddresses);
            case VmInstruction.Pop pop -> memoryMappingTestCaseService.createTestCases(testModule, variableAddresses);
            case VmInstruction.Label label -> branchMappingTestCaseService.createTestCases(testModule);
            case VmInstruction.Goto jump -> branchMappingTestCaseService.createTestCases(testModule);
            case VmInstruction.IfGoto jump -> branchMappingTestCaseService.createTestCases(testModule);
            case VmInstruction.Function function ->
                functionMappingTestCaseService.createTestCases(testModule, labelAddresses);
            case VmInstruction.Call call -> functionMappingTestCaseService.createTestCases(testModule, labelAddresses);
            case VmInstruction.Return ignored ->
                functionMappingTestCaseService.createTestCases(testModule, labelAddresses);
        };
        // Combine the compiled program, its entry address and the test cases.
        int entryProgramCounter = switch (testInstruction) {
            case VmInstruction.Label label -> branchMappingTestCaseService.entryProgramCounter(testModule);
            case VmInstruction.Function function -> FunctionMappingProgramService.FUNCTION_ENTRY_PROGRAM_COUNTER;
            default -> staticSymbols.size();
        };
        CompiledMappingTestSuite testSuite =
                new CompiledMappingTestSuite(binaryProgram, entryProgramCounter, testCases);
        return testSuite;
    }

    /** Selects the RAM expectations that belong to the arithmetic instruction under test. */
    private List<MappingTestCase> createArithmeticCases(VmArithmeticCommand command) {
        List<MappingTestCase> testCases = switch (command) {
            case ADD -> arithmeticMappingTestCaseService.createAdditionCases();
            case SUB -> arithmeticMappingTestCaseService.createSubtractionCases();
            case AND -> arithmeticMappingTestCaseService.createBitwiseAndCases();
            case OR -> arithmeticMappingTestCaseService.createBitwiseOrCases();
            case NEG -> arithmeticMappingTestCaseService.createNegationCases();
            case NOT -> arithmeticMappingTestCaseService.createBitwiseNotCases();
            case EQ -> arithmeticMappingTestCaseService.createEqualityCases();
            case LT -> arithmeticMappingTestCaseService.createLessThanCases();
            case GT -> arithmeticMappingTestCaseService.createGreaterThanCases();
        };
        return testCases;
    }

    /** Pairs each CPU execution with its test case and returns RAM comparisons and completion details. */
    public MappingValidationResult compareResults(
            String vmPattern, List<CompiledMappingTestSuite> testSuites, List<CpuExecutionResult> executions) {
        int caseCount =
                testSuites.stream().mapToInt(suite -> suite.cases().size()).sum();
        if (executions.size() != caseCount) {
            throw new IllegalStateException("CPU result count does not match the mapping cases");
        }

        // Results follow program order and then case order, with an exit address for each compiled program.
        List<MappingCaseResult> caseResults = new ArrayList<>();
        for (CompiledMappingTestSuite testSuite : testSuites) {
            int firstExecutionIndex = caseResults.size();
            int endExecutionIndex = firstExecutionIndex + testSuite.cases().size();
            List<CpuExecutionResult> suiteExecutions = executions.subList(firstExecutionIndex, endExecutionIndex);
            List<MappingCaseResult> suiteResults = compareSuiteResults(testSuite, suiteExecutions);
            caseResults.addAll(suiteResults);
        }

        // A mapping passes only when every executed case passes.
        boolean passed = caseResults.stream().allMatch(MappingCaseResult::passed);
        MappingValidationResult validationResult = new MappingValidationResult(vmPattern, passed, caseResults);
        return validationResult;
    }

    /** Compares one program's cases using the exit address of that compiled program. */
    private List<MappingCaseResult> compareSuiteResults(
            CompiledMappingTestSuite testSuite, List<CpuExecutionResult> executionResults) {
        int expectedProgramCounter = testSuite.program().instructions().size() - 1;
        List<MappingCaseResult> caseResults = new ArrayList<>();
        for (int caseIndex = 0; caseIndex < testSuite.cases().size(); caseIndex++) {
            MappingTestCase testCase = testSuite.cases().get(caseIndex);
            CpuExecutionResult executionResult = executionResults.get(caseIndex);
            MappingCaseResult caseResult = compareTestCase(testCase, executionResult, expectedProgramCounter);
            caseResults.add(caseResult);
        }
        List<MappingCaseResult> caseResultSnapshot = List.copyOf(caseResults);
        return caseResultSnapshot;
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
            RamValueCheck ramCheck = new RamValueCheck(address, initialValue, expectedValue, actualValue, passed);
            ramChecks.add(ramCheck);
        }
        List<RamValueCheck> ramCheckSnapshot = List.copyOf(ramChecks);
        return ramCheckSnapshot;
    }
}
