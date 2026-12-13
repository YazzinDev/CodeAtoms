package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.localMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

/** Validates every available representation of the six official Project 11 programs in both optimization modes. */
class Project11TraceValidationTest {
    private static Stream<Arguments> programs() {
        return Stream.of(
                        variants("Seven", "Main.jack"),
                        variants("ConvertToBin", "Main.jack"),
                        variants("Average", "Main.jack"),
                        variants("ComplexArrays", "Main.jack"),
                        variants("Square", "Main.jack", "Square.jack", "SquareGame.jack"),
                        variants("Pong", "Main.jack", "Ball.jack", "Bat.jack", "PongGame.jack"))
                .flatMap(variants -> variants);
    }

    private static Stream<Arguments> variants(String program, String... files) {
        return Stream.of(Arguments.of(program, false, files), Arguments.of(program, true, files));
    }

    @ParameterizedTest(name = "{0}, optimizations enabled = {1}")
    @MethodSource("programs")
    @DisplayName("All available text, tree and relation data form a valid Project 11 trace")
    void validatesCompleteTrace(String program, boolean optimize, String[] files) {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, files);
        Set<OptimizationRule> rules = optimize ? EnumSet.allOf(OptimizationRule.class) : Set.of();
        boolean includeMachineCode = localMappingsAvailable();
        List<VmHackMapping> mappings =
                includeMachineCode ? new ClasspathVmHackMappingSource().loadMappings() : List.of();

        // Act
        CompilationOutcome outcome = TraceProjectionTestFactory.service().compile(sources, rules, mappings);

        // Assert
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        CompilationTrace trace = ((CompilationOutcome.Success) outcome).trace();
        assertThat(trace.relations()).isNotEmpty();
        if (!optimize) {
            assertThat(trace.optimizationSteps()).isEmpty();
        }
        for (String file : files) {
            assertThat(trace.representations())
                    .filteredOn(view -> view.sources().equals(List.of(file)))
                    .extracting(Representation::displayName)
                    .containsSubsequence("Jack", "AST", "VM");
        }

        // Without local mappings the compiler stops at VM. Oversized programs stop at Hack.
        String lastStage = trace.representations().getLast().displayName();
        System.out.printf("%s, optimizations enabled = %s, validating through %s%n", program, optimize, lastStage);
        if (includeMachineCode) {
            assertThat(lastStage).isIn("Hack", "Binary");
        } else {
            assertThat(lastStage).isEqualTo("VM");
        }
        assertThatCode(() -> new CompilationTraceValidationService().validate(trace))
                .doesNotThrowAnyException();
    }
}
