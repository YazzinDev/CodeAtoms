package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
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

@DisplayName("Project 11 ROM usage with and without Jack optimizations")
class Project11RomSizeTest {
    private static final long ROM_CAPACITY = 32_768;

    private static Stream<Arguments> programs() {
        return Stream.of(
                        bothVariants("Seven", true, "Main.jack"),
                        bothVariants("ConvertToBin", true, "Main.jack"),
                        bothVariants("Average", false, "Main.jack"),
                        bothVariants("ComplexArrays", false, "Main.jack"),
                        bothVariants("Square", false, "Main.jack", "Square.jack", "SquareGame.jack"),
                        bothVariants("Pong", false, "Main.jack", "Ball.jack", "Bat.jack", "PongGame.jack"))
                .flatMap(cases -> cases);
    }

    private static Stream<Arguments> bothVariants(String program, boolean shouldFit, String... files) {
        return Stream.of(Arguments.of(program, false, shouldFit, files), Arguments.of(program, true, shouldFit, files));
    }

    @ParameterizedTest(name = "{0}, optimizations enabled = {1}, expected to fit = {2}")
    @MethodSource("programs")
    @DisplayName("Only Seven and ConvertToBin fit in Hack ROM with the evaluation mappings")
    void checksRomCapacity(String program, boolean optimize, boolean shouldFit, String[] files) {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, files);
        Set<OptimizationRule> rules = optimize ? EnumSet.allOf(OptimizationRule.class) : Set.of();
        CompilationService compilationService = TraceProjectionTestFactory.service();
        var mappings = new ClasspathVmHackMappingSource().loadMappings();

        // Act
        CompilationOutcome outcome = compilationService.compile(sources, rules, mappings);

        // Assert
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        CompilationOutcome.Success compilation = (CompilationOutcome.Success) outcome;
        long words = countRomWords(compilation.trace().representations());
        System.out.printf(
                "%s, optimizations enabled = %s, ROM words = %d / %d%n", program, optimize, words, ROM_CAPACITY);

        if (shouldFit) {
            assertThat(words).isBetween(1L, ROM_CAPACITY);
        } else {
            assertThat(words).isGreaterThan(ROM_CAPACITY);
        }
    }

    /** Only A and C instructions occupy ROM. Labels and comments take no space. */
    private long countRomWords(List<Representation> representations) {
        Representation hack = representations.stream()
                .filter(stage -> stage.displayName().equals("Hack"))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing Hack representation"));
        String assembly = ((TextContent) hack.content()).text();
        return assembly.lines()
                .map(line -> line.split("//", 2)[0].strip())
                .filter(line -> !line.isEmpty() && !line.startsWith("("))
                .count();
    }
}
