package dev.yazzin.backend.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.Stage;
import dev.yazzin.backend.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.support.runtime.EmulatorAvailability;
import dev.yazzin.backend.support.runtime.HackProgramTestRunner;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;

@Tag("hack-runtime")
@ExtendWith(EmulatorAvailability.class)
@DisplayName("CompilationService output executed by the official CPU emulator")
class CompilationRuntimeTest {
    private static final List<Integer> OBSERVED_RAM_ADDRESSES = List.of(8000, 8001, 8002);
    private static final int CPU_CYCLE_BUDGET = 2_000_000;
    private static final int ROM_WORD_CAPACITY = 32768;

    @TempDir
    Path directory;

    private final CompilationService compilationService = TraceProjectionTestFactory.service();
    private final HackProgramTestRunner hackProgramTestRunner = new HackProgramTestRunner();

    @Test
    @DisplayName("Compiled Hack assembly runs bundled OS arithmetic, class statics and recursive calls")
    void executesCompleteProgramAsAssembly() throws Exception {
        // Arrange
        List<SourceDocument> sources =
                JackSourceTestFactory.loadProgramSources("cpu-runtime/full-program", "Main.jack", "Helper.jack");

        // Act
        CompilationOutcome compilation = compilationService.compile(sources, List.of(), Set.of());
        String assemblyText = compiledStageText(compilation, Stage.HACK);
        List<Integer> observedRamValues = hackProgramTestRunner.runAssembly(
                directory, assemblyText, Map.of(), OBSERVED_RAM_ADDRESSES, CPU_CYCLE_BUDGET);

        // Assert
        assertThat(observedRamValues).containsExactly(51, 9, 10);
        assertThat(compiledStageText(compilation, Stage.BINARY).lines().count()).isLessThanOrEqualTo(ROM_WORD_CAPACITY);
    }

    @Test
    @DisplayName("Compiled binary runs bundled OS arithmetic, class statics and recursive calls without reassembly")
    void executesCompleteProgramAsBinary() throws Exception {
        // Arrange
        List<SourceDocument> sources =
                JackSourceTestFactory.loadProgramSources("cpu-runtime/full-program", "Main.jack", "Helper.jack");

        // Act
        CompilationOutcome compilation = compilationService.compile(sources, List.of(), Set.of());
        String binaryText = compiledStageText(compilation, Stage.BINARY);
        List<Integer> observedRamValues = hackProgramTestRunner.runBinary(
                directory, binaryText, Map.of(), OBSERVED_RAM_ADDRESSES, CPU_CYCLE_BUDGET);

        // Assert
        assertThat(observedRamValues).containsExactly(51, 9, 10);
    }

    /** Reads executable stage text from a successful compilation and reports fixture failures directly. */
    private String compiledStageText(CompilationOutcome compilation, Stage stage) {
        if (!(compilation instanceof CompilationOutcome.Success success)) {
            throw new AssertionError("Expected a compiled CPU program but received " + compilation);
        }
        Representation representation = success.trace().representations().stream()
                .filter(candidate -> candidate.stage() == stage)
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing compiled stage " + stage));
        return ((TextContent) representation.content()).text();
    }
}
