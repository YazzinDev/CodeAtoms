package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static dev.yazzin.backend.support.runtime.OfficialAssemblerAssertions.assertMatchesOfficialAssembler;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.expectedRamValues;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.support.runtime.HackProgramTestRunner;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("hack-runtime")
@DisplayName("CompilationService output executed by the official CPU emulator")
class CompilationRuntimeTest {
    private static final List<Integer> OBSERVED_RAM_ADDRESSES = List.of(8000, 8001, 8002);
    private static final int CPU_CYCLE_BUDGET = 2_000_000;
    private static final int CHARACTER_OUTPUT_CPU_CYCLE_BUDGET = 100_000_000;

    @TempDir
    Path directory;

    private final CompilationService compilationService = TraceProjectionTestFactory.service();
    private final HackProgramTestRunner hackProgramTestRunner = new HackProgramTestRunner();

    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = {"Seven", "ConvertToBin"})
    @DisplayName("Project 11 programs that fit ROM match the official assembler bit for bit")
    void matchesOfficialAssemblerForGeneratedHack(String program) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, "Main.jack");

        // Act
        CompilationOutcome compilation =
                compilationService.compile(sources, Set.of(), new ClasspathVmHackMappingSource().loadMappings());

        // Assert
        assertMatchesOfficialAssembler(
                directory, compiledStageText(compilation, "Hack"), compiledStageText(compilation, "Binary"));
    }

    @Test
    @DisplayName("Compiled Hack assembly runs bundled OS arithmetic, class statics and recursive calls")
    void executesCompleteProgramAsAssembly() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources =
                JackSourceTestFactory.loadProgramSources("cpu-runtime/full-program", "Main.jack", "RecursiveSum.jack");

        // Act
        CompilationOutcome compilation =
                compilationService.compile(sources, Set.of(), new ClasspathVmHackMappingSource().loadMappings());
        String assemblyText = compiledStageText(compilation, "Hack");
        List<Integer> observedRamValues = hackProgramTestRunner.runAssembly(
                directory, assemblyText, Map.of(), OBSERVED_RAM_ADDRESSES, CPU_CYCLE_BUDGET);

        // Assert
        assertThat(observedRamValues).containsExactly(51, 9, 10);
        assertMatchesOfficialAssembler(directory, assemblyText, compiledStageText(compilation, "Binary"));
    }

    @Test
    @DisplayName("Compiled binary runs bundled OS arithmetic, class statics and recursive calls without reassembly")
    void executesCompleteProgramAsBinary() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources =
                JackSourceTestFactory.loadProgramSources("cpu-runtime/full-program", "Main.jack", "RecursiveSum.jack");

        // Act
        CompilationOutcome compilation =
                compilationService.compile(sources, Set.of(), new ClasspathVmHackMappingSource().loadMappings());
        String binaryText = compiledStageText(compilation, "Binary");
        List<Integer> observedRamValues = hackProgramTestRunner.runBinary(
                directory, binaryText, Map.of(), OBSERVED_RAM_ADDRESSES, CPU_CYCLE_BUDGET);

        // Assert
        assertThat(observedRamValues).containsExactly(51, 9, 10);
    }

    @Test
    @DisplayName("Compiled binary renders every font character with the expected screen pixels")
    void rendersEveryCharacterAsBinary() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        String characterOutputSource = readLfText("/bundled-os/character-output/Main.jack");
        List<SourceDocument> sources = List.of(new SourceDocument("Main.jack", characterOutputSource));
        List<Integer> expectedScreenWords = expectedRamValues("/bundled-os/character-output/font-glyphs.expected.txt");
        List<Integer> expectedRamWords = new ArrayList<>(List.of(1, 42));
        expectedRamWords.addAll(expectedScreenWords);
        expectedRamWords.add(-256);
        List<Integer> observedScreenAddresses = IntStream.range(16384, 16384 + expectedScreenWords.size() + 1)
                .boxed()
                .toList();
        List<Integer> observedRamAddresses = new ArrayList<>(List.of(8190, 8191));
        observedRamAddresses.addAll(observedScreenAddresses);

        // Act
        CompilationOutcome compilation =
                compilationService.compile(sources, Set.of(), new ClasspathVmHackMappingSource().loadMappings());
        String binaryText = compiledStageText(compilation, "Binary");
        List<Integer> observedRamWords = hackProgramTestRunner.runBinary(
                directory, binaryText, Map.of(), observedRamAddresses, CHARACTER_OUTPUT_CPU_CYCLE_BUDGET);

        // Assert
        assertThat(observedRamWords.subList(0, 2))
                .as("The font fixture completes before screen pixels are compared")
                .containsExactly(1, 42);
        assertThat(observedRamWords).containsExactlyElementsOf(expectedRamWords);
    }

    /** Reads executable stage text from a successful compilation and reports fixture failures directly. */
    private String compiledStageText(CompilationOutcome compilation, String stage) {
        if (!(compilation instanceof CompilationOutcome.Success success)) {
            throw new AssertionError("Expected a compiled CPU program but received " + compilation);
        }
        Representation representation = success.trace().representations().stream()
                .filter(candidate -> stage.equals(candidate.displayName()))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing compiled stage " + stage));
        return ((TextContent) representation.content()).text();
    }
}
