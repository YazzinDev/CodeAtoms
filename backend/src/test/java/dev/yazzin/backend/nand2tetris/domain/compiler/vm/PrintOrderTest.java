package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.CONSTANT_FOLDING;
import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.CONSTANT_PROPAGATION;
import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION;
import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.UNREACHABLE_CODE_ELIMINATION;
import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.UNUSED_VARIABLE_ELIMINATION;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import java.nio.file.Path;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

@DisplayName("Optimizations preserve the order of printed numbers")
class PrintOrderTest {
    private static final String PROGRAM_FOLDER = "print-order";
    private static final Set<OptimizationRule> DEAD_ASSIGNMENTS_ONLY = Set.of(DEAD_ASSIGNMENT_ELIMINATION);

    private static final int COMPLETION_MARKER_ADDRESS = 8190;
    private static final int PRINT_COUNT_ADDRESS = 8999;
    private static final int FIRST_PRINT_ADDRESS = 9000;
    private static final int SECOND_PRINT_ADDRESS = 9001;
    private static final int THIRD_PRINT_ADDRESS = 9002;
    private static final int INITIAL_OUTPUT_VALUE = -123;

    @Test
    @DisplayName("Without optimization the program keeps both branches and all three calls to Main.emit")
    void keepsAllThreeCallsWithoutOptimization() {
        // Arrange
        Set<OptimizationRule> rules = Set.of();

        // Act
        OptimizedVmTestProgram program = OptimizedVmTestProgram.compile(PROGRAM_FOLDER, rules);

        // Assert
        assertThat(program.optimizationResult().steps()).isEmpty();
        program.assertVmMatchesFile("print-order.unoptimized.expected.vm");
    }

    @Test
    @DisplayName("Dead assignment elimination removes only the initial assignment of 99")
    void removesOnlyTheAssignmentOf99() {
        // Arrange
        Set<OptimizationRule> rules = DEAD_ASSIGNMENTS_ONLY;

        // Act
        OptimizedVmTestProgram program = OptimizedVmTestProgram.compile(PROGRAM_FOLDER, rules);

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(1);
        program.assertJackChange(1, DEAD_ASSIGNMENT_ELIMINATION, "let dead = 99;", "");
        program.assertVmMatchesFile("dead-assignment.expected.vm");
    }

    @Test
    @DisplayName("All five rules keep the calls that print 12 and 34 and replace the return value with 5")
    void keepsBothPrintCallsAfterEightSteps() {
        // Arrange
        Set<OptimizationRule> rules = EnumSet.allOf(OptimizationRule.class);

        // Act
        OptimizedVmTestProgram program = OptimizedVmTestProgram.compile(PROGRAM_FOLDER, rules);

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(8);
        program.assertJackChange(1, CONSTANT_FOLDING, "let x = (2 + 3);", "let x = 5;");
        program.assertJackChange(2, CONSTANT_PROPAGATION, "if ((x = 5))", "if ((5 = 5))");
        program.assertJackChange(3, CONSTANT_FOLDING, "if ((5 = 5))", "if (true)");
        program.assertJackChange(
                4,
                UNREACHABLE_CODE_ELIMINATION,
                "if (true) { let dead = Main.emit(12); } else { let dead = Main.emit(90); }",
                "let dead = Main.emit(12);");
        program.assertJackChange(5, CONSTANT_PROPAGATION, "return x;", "return 5;");
        program.assertJackChange(6, DEAD_ASSIGNMENT_ELIMINATION, "let dead = 99;", "");
        program.assertJackChange(7, DEAD_ASSIGNMENT_ELIMINATION, "let x = 5;", "");
        program.assertJackChange(8, UNUSED_VARIABLE_ELIMINATION, "var int x;", "");
        program.assertVmMatchesFile("all-rules.expected.vm");
    }

    @ParameterizedTest
    @MethodSource("ruleSelections")
    @Tag("vm-runtime")
    @DisplayName("Main.run prints exactly 12 then 34 and returns five")
    void prints12Then34(Set<OptimizationRule> rules, @TempDir Path directory) throws Exception {
        // Arrange
        OptimizedVmTestProgram program = OptimizedVmTestProgram.compile(PROGRAM_FOLDER, rules);
        Map<Integer, Integer> initialRam = Map.of(
                PRINT_COUNT_ADDRESS,
                0,
                FIRST_PRINT_ADDRESS,
                INITIAL_OUTPUT_VALUE,
                SECOND_PRINT_ADDRESS,
                INITIAL_OUTPUT_VALUE,
                THIRD_PRINT_ADDRESS,
                INITIAL_OUTPUT_VALUE);
        List<Integer> observedRamAddresses = List.of(
                COMPLETION_MARKER_ADDRESS,
                PRINT_COUNT_ADDRESS,
                FIRST_PRINT_ADDRESS,
                SECOND_PRINT_ADDRESS,
                THIRD_PRINT_ADDRESS);

        // Act
        VmExecutionResult execution = program.runMain(directory, initialRam, observedRamAddresses);

        // Assert
        assertThat(execution.returnValue()).isEqualTo(5);
        assertThat(execution.observedRamValues()).containsExactly(1, 2, 12, 34, INITIAL_OUTPUT_VALUE);
    }

    private static Stream<Set<OptimizationRule>> ruleSelections() {
        return Stream.of(Set.of(), DEAD_ASSIGNMENTS_ONLY, EnumSet.allOf(OptimizationRule.class));
    }
}
