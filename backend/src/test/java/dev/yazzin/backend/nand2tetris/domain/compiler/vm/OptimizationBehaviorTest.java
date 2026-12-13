package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.CONSTANT_FOLDING;
import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.CONSTANT_PROPAGATION;
import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION;
import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.UNREACHABLE_CODE_ELIMINATION;
import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.UNUSED_VARIABLE_ELIMINATION;
import static dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver.NONE;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmArithmeticCommand;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmSegment;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import dev.yazzin.backend.support.runtime.VmProgramTestRunner;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("vm-runtime")
@DisplayName("Jack transformations and observable VM behavior with and without optimization")
class OptimizationBehaviorTest {
    private static final String FOLDER = "optimization-experiments/behavior";
    private static final int PRINT_COUNT = 8999;
    private static final int FIRST_PRINT = 9000;

    @TempDir
    Path directory;

    @Test
    @DisplayName("Folding evaluates both operands and their product")
    void foldsArithmetic() throws Exception {
        // Act
        var program = compare("ConstantArithmetic.calculate", List.of(), Set.of(CONSTANT_FOLDING), 15, List.of());

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(3);
        program.assertJackChange(1, CONSTANT_FOLDING, "(2 + 3)", "5");
        program.assertJackChange(2, CONSTANT_FOLDING, "(4 - 1)", "3");
        program.assertJackChange(3, CONSTANT_FOLDING, "(5 * 3)", "15");
    }

    @Test
    @DisplayName("Folding represents signed overflow with a legal Jack expression")
    void foldsOverflow() throws Exception {
        // Act
        var program = compare("IntegerOverflow.calculate", List.of(), Set.of(CONSTANT_FOLDING), -32768, List.of());

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(1);
        program.assertJackChange(1, CONSTANT_FOLDING, "(32767 + 1)", "(~32767)");
    }

    @ParameterizedTest
    @CsvSource({"false,12", "true,15"})
    @DisplayName("Only price is constant across both shipping paths")
    void keepsConditionalShipping(boolean express, int expectedPrice) throws Exception {
        // Arrange
        List<Integer> arguments = List.of(express ? 1 : 0);

        // Act
        var program = compare(
                "PriceCalculation.calculate", arguments, Set.of(CONSTANT_PROPAGATION), expectedPrice, List.of());

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(1);
        program.assertJackChange(1, CONSTANT_PROPAGATION, "return (price + shipping);", "return (10 + shipping);");
    }

    @Test
    @DisplayName("Only the reachable print remains and runs once")
    void keepsReachablePrint() throws Exception {
        // Act
        var program =
                compare("ConditionalOutput.print", List.of(), Set.of(UNREACHABLE_CODE_ELIMINATION), null, List.of(10));

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(1);
        program.assertJackChange(
                1,
                UNREACHABLE_CODE_ELIMINATION,
                "if (true) { do Output.printInt(10); } else { do Output.printInt(20); }",
                "do Output.printInt(10);");
    }

    @Test
    @DisplayName("The overwritten zero assignment disappears")
    void removesOverwrittenValue() throws Exception {
        // Act
        var program =
                compare("OverwrittenValue.calculate", List.of(10), Set.of(DEAD_ASSIGNMENT_ELIMINATION), 11, List.of());

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(1);
        program.assertJackChange(1, DEAD_ASSIGNMENT_ELIMINATION, "let result = 0;", "");
    }

    @Test
    @DisplayName("Both calls increment the static counter even though the first result is overwritten")
    void keepsCounterCalls() throws Exception {
        // Act
        var program = compare("CallCounter.run", List.of(), Set.of(DEAD_ASSIGNMENT_ELIMINATION), 2, List.of());

        // Assert
        assertThat(program.optimizationResult().steps()).isEmpty();
        assertThat(program.vmModule().text().lines().filter("call CallCounter.next 0"::equals))
                .hasSize(2);
    }

    @Test
    @DisplayName("Both routines share the new static index and shipping moves to local zero")
    void compactsVariableIndexes() throws Exception {
        // Act
        var program =
                compare("UnusedVariables.calculate", List.of(10), Set.of(UNUSED_VARIABLE_ELIMINATION), 12, List.of());

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(2);
        program.assertJackChange(1, UNUSED_VARIABLE_ELIMINATION, "var int unusedLocal;", "");
        program.assertJackChange(2, UNUSED_VARIABLE_ELIMINATION, "static int unusedStatic;", "");
    }

    @Test
    @DisplayName("All five rules follow priority and preserve the two prints in order")
    void combinesAllRules() throws Exception {
        // Act
        var program = compare(
                "OptimizationChain.calculate", List.of(), EnumSet.allOf(OptimizationRule.class), 5, List.of(5, 6));

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(10);
        program.assertJackChange(1, CONSTANT_FOLDING, "(2 + 3)", "5");
        program.assertJackChange(2, CONSTANT_PROPAGATION, "if ((result = 5))", "if ((5 = 5))");
        program.assertJackChange(3, CONSTANT_FOLDING, "(5 = 5)", "true");
        program.assertJackChange(
                4,
                UNREACHABLE_CODE_ELIMINATION,
                "if (true) { do Output.printInt(result); } else { do Output.printInt(0); }",
                "do Output.printInt(result);");
        program.assertJackChange(5, CONSTANT_PROPAGATION, "Output.printInt(result)", "Output.printInt(5)");
        program.assertJackChange(6, CONSTANT_PROPAGATION, "(result + 1)", "(5 + 1)");
        program.assertJackChange(7, CONSTANT_FOLDING, "(5 + 1)", "6");
        program.assertJackChange(8, CONSTANT_PROPAGATION, "return result;", "return 5;");
        program.assertJackChange(9, DEAD_ASSIGNMENT_ELIMINATION, "let result = 5;", "");
        program.assertJackChange(10, UNUSED_VARIABLE_ELIMINATION, "var int result;", "");
        assertThat(new JackTextRenderingService()
                        .render(program.optimizationResult().finalClassNodes().getFirst())
                        .text())
                .isEqualToNormalizingWhitespace("""
                class OptimizationChain {
                    function int calculate() {
                        do Output.printInt(5);
                        do Output.printInt(6);
                        return 5;
                    }
                }
                """);
    }

    private OptimizedVmTestProgram compare(
            String function,
            List<Integer> arguments,
            Set<OptimizationRule> rules,
            Integer expectedReturn,
            List<Integer> expectedPrints)
            throws IOException, InterruptedException {
        // Arrange
        String className = function.split("[.]")[0];
        SourceDocument source = JackSourceTestFactory.optimizationProgram(FOLDER, className + ".jack");
        JackAstCompilationResult result = CompilerTestFactory.jackCompiler().compile(List.of(source), NONE);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        List<ClassNode> classes = ((JackAstCompilationResult.Success) result).classes();

        // Act
        var original = compile(classes, Set.of());
        var optimized = compile(classes, rules);
        var before = execute(original, function, arguments, "original");
        var after = execute(optimized, function, arguments, "optimized");

        // Assert
        assertThat(original.optimizationResult().steps()).isEmpty();
        assertResult(before, expectedReturn, expectedPrints, "original");
        assertResult(after, expectedReturn, expectedPrints, "optimized");
        if (className.equals("UnusedVariables")) {
            assertVariableIndexes(original, 1);
            assertVariableIndexes(optimized, 0);
        }
        return optimized;
    }

    private OptimizedVmTestProgram compile(List<ClassNode> classes, Set<OptimizationRule> rules) {
        AstOptimizationResult result = new AstOptimizationService().optimize(classes, rules, NONE);
        VmModule module =
                new VmCompiler().compile(result.finalClassNodes(), NONE).getFirst();
        return new OptimizedVmTestProgram(FOLDER, result, render(module));
    }

    private RenderedVmModule render(VmModule module) {
        return new RenderedVmModule(module, new VmTextRenderingService().render(module));
    }

    private VmExecutionResult execute(
            OptimizedVmTestProgram program, String function, List<Integer> arguments, String variant)
            throws IOException, InterruptedException {
        // The runner accepts nonnegative constants. Convert 0 and 1 to Jack false and true in a separate module.
        List<RenderedVmModule> modules = List.of(program.vmModule());
        String entry = function;
        if (function.equals("PriceCalculation.calculate")) {
            entry = "Input.price";
            VmModule input = new VmModule(
                    "Input",
                    List.of(
                            new VmInstruction.Function(entry, 0),
                            new VmInstruction.Push(VmSegment.ARGUMENT, 0),
                            new VmInstruction.Arithmetic(VmArithmeticCommand.NEG),
                            new VmInstruction.Call(function, 1),
                            new VmInstruction.Return()));
            modules = List.of(program.vmModule(), render(input));
        }

        // Record the actual transformations, VM commands and observations in the Gradle test report.
        System.out.println(function + arguments + " " + variant);
        JackTextRenderingService renderer = new JackTextRenderingService();
        System.out.println(renderer.render(
                        program.optimizationResult().originalClassNodes().getFirst())
                .text());
        for (AstOptimizationStep step : program.optimizationResult().steps()) {
            System.out.println(step.rule());
            System.out.println(renderer.render(step.optimizedClassNode()).text());
        }
        System.out.println(program.vmModule().text());
        VmExecutionResult result = new VmProgramTestRunner()
                .runFunction(
                        Files.createDirectory(directory.resolve(variant)),
                        modules,
                        entry,
                        arguments,
                        Map.of(PRINT_COUNT, 0),
                        List.of(PRINT_COUNT, FIRST_PRINT, FIRST_PRINT + 1),
                        List.of(),
                        List.of());
        System.out.println(result);
        return result;
    }

    private void assertResult(
            VmExecutionResult result, Integer expectedReturn, List<Integer> expectedPrints, String variant) {
        if (expectedReturn != null) {
            assertThat(result.returnValue()).as("%s return", variant).isEqualTo(expectedReturn);
        }
        assertThat(result.observedRamValues().getFirst())
                .as("%s print count", variant)
                .isEqualTo(expectedPrints.size());
        assertThat(result.observedRamValues().subList(1, 1 + expectedPrints.size()))
                .as("%s prints", variant)
                .isEqualTo(expectedPrints);
    }

    private void assertVariableIndexes(OptimizedVmTestProgram program, int index) {
        assertThat(program.vmModule().text())
                .isEqualToNormalizingWhitespace("""
                function UnusedVariables.getTotal 0
                push static %d
                return
                function UnusedVariables.calculate %d
                push constant 2
                pop local %d
                push argument 0
                push local %d
                add
                pop static %d
                call UnusedVariables.getTotal 0
                return
                """.formatted(index, index + 1, index, index, index));
    }
}
