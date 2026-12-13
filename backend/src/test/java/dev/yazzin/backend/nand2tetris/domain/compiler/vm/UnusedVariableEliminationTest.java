package dev.yazzin.backend.nand2tetris.domain.compiler.vm;

import static dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule.UNUSED_VARIABLE_ELIMINATION;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.support.runtime.VmExecutionResult;
import java.nio.file.Path;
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

@DisplayName("Removing unused local and static variables")
class UnusedVariableEliminationTest {
    private static final String PROGRAM_FOLDER = "unused-variables";
    private static final Set<OptimizationRule> UNUSED_VARIABLES_ONLY = Set.of(UNUSED_VARIABLE_ELIMINATION);

    private static final int COMPLETION_MARKER_ADDRESS = 8190;
    private static final int LOCAL_VALUE_ADDRESS = 8000;
    private static final int STATIC_VALUE_ADDRESS = 8001;
    private static final int FIELD_VALUE_ADDRESS = 8002;
    private static final int FIELD_TAG_ADDRESS = 8003;
    private static final int INITIAL_OUTPUT_VALUE = -123;

    @Test
    @DisplayName("Without optimization the local and static variables keep their indexes")
    void keepsVariableIndexesWithoutOptimization() {
        // Arrange
        Set<OptimizationRule> rules = Set.of();

        // Act
        OptimizedVmTestProgram program = OptimizedVmTestProgram.compile(PROGRAM_FOLDER, rules);

        // Assert
        assertThat(program.optimizationResult().steps()).isEmpty();
        program.assertVmMatchesFile("unused-variables.unoptimized.expected.vm");
    }

    @Test
    @DisplayName("Removing two unused variables changes the local and static indexes and keeps the field indexes")
    void removesUnusedVariablesAndKeepsFieldIndexes() {
        // Arrange
        Set<OptimizationRule> rules = UNUSED_VARIABLES_ONLY;

        // Act
        OptimizedVmTestProgram program = OptimizedVmTestProgram.compile(PROGRAM_FOLDER, rules);

        // Assert
        assertThat(program.optimizationResult().steps()).hasSize(2);
        program.assertJackChange(1, UNUSED_VARIABLE_ELIMINATION, "var int unusedLocal;", "");
        program.assertJackChange(2, UNUSED_VARIABLE_ELIMINATION, "static int unusedStatic;", "");
        program.assertVmMatchesFile("unused-variable.expected.vm");
    }

    @ParameterizedTest
    @MethodSource("ruleSelections")
    @Tag("vm-runtime")
    @DisplayName("Main.run returns 68 and records the local, shared static and both field values")
    void readsTheLocalStaticAndFieldValues(Set<OptimizationRule> rules, @TempDir Path directory) throws Exception {
        // Arrange
        OptimizedVmTestProgram program = OptimizedVmTestProgram.compile(PROGRAM_FOLDER, rules);
        Map<Integer, Integer> initialRam = Map.of(
                LOCAL_VALUE_ADDRESS,
                INITIAL_OUTPUT_VALUE,
                STATIC_VALUE_ADDRESS,
                INITIAL_OUTPUT_VALUE,
                FIELD_VALUE_ADDRESS,
                INITIAL_OUTPUT_VALUE,
                FIELD_TAG_ADDRESS,
                INITIAL_OUTPUT_VALUE);
        List<Integer> observedRamAddresses = List.of(
                COMPLETION_MARKER_ADDRESS,
                LOCAL_VALUE_ADDRESS,
                STATIC_VALUE_ADDRESS,
                FIELD_VALUE_ADDRESS,
                FIELD_TAG_ADDRESS);

        // Act
        VmExecutionResult execution = program.runMain(directory, initialRam, observedRamAddresses);

        // Assert
        assertThat(execution.returnValue()).isEqualTo(68);
        assertThat(execution.observedRamValues()).containsExactly(1, 13, 24, 31, 7);
    }

    private static Stream<Set<OptimizationRule>> ruleSelections() {
        return Stream.of(Set.of(), UNUSED_VARIABLES_ONLY);
    }
}
