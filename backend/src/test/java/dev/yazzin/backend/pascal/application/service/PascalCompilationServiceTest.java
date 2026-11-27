package dev.yazzin.backend.pascal.application.service;

import static dev.yazzin.backend.pascal.support.PascalTraceTestFactory.traceAssemblyService;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import dev.yazzin.backend.pascal.domain.compiler.StupsPascalCompiler;
import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.pascal.domain.service.trace.PascalTraceAssemblyService;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.support.compiler.ConcurrentCompilations;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

@DisplayName("Pascal compilation service")
class PascalCompilationServiceTest {
    @Test
    @DisplayName("Passes the real compiler result and its observations to trace assembly")
    void passesCollectedCompilationToAssembly() {
        // Arrange
        StupsPascalCompiler stupsPascalCompiler = new StupsPascalCompiler();
        PascalTraceAssemblyService pascalTraceAssemblyService = mock(PascalTraceAssemblyService.class);
        PascalCompilationService pascalCompilationService =
                new PascalCompilationService(stupsPascalCompiler, pascalTraceAssemblyService);
        SourceDocument sourceDocument = new SourceDocument("hello.pas", "program hello; begin writeln(1) end.");
        CompilationTrace assembledTrace = new CompilationTrace(List.of(), List.of(), List.of());
        when(pascalTraceAssemblyService.assemble(any())).thenReturn(assembledTrace);

        // Act
        CompilationOutcome outcome = pascalCompilationService.compile(sourceDocument);

        // Assert
        ArgumentCaptor<CollectedPascalCompilation> compilationCaptor =
                ArgumentCaptor.forClass(CollectedPascalCompilation.class);
        verify(pascalTraceAssemblyService).assemble(compilationCaptor.capture());
        CollectedPascalCompilation collectedCompilation = compilationCaptor.getValue();
        assertThat(collectedCompilation.sourceDocument()).isSameAs(sourceDocument);
        assertThat(collectedCompilation.compilationResult().jasmin()).contains(".class public hello", "ldc 1");
        assertThat(collectedCompilation.observations().sourceFragments()).isNotEmpty();
        assertThat(collectedCompilation.observations().treeFragments()).isNotEmpty();
        assertThat(collectedCompilation.observations().jasminFragments()).isNotEmpty();
        assertThat(collectedCompilation.observations().relations()).isNotEmpty();
        assertThat(outcome).isEqualTo(new CompilationOutcome.Success(assembledTrace, List.of()));
    }

    @Test
    @DisplayName("Source diagnostics prevent trace assembly")
    void stopsBeforeAssemblyOnSourceErrors() {
        // Arrange
        PascalTraceAssemblyService pascalTraceAssemblyService = mock(PascalTraceAssemblyService.class);
        PascalCompilationService pascalCompilationService =
                new PascalCompilationService(new StupsPascalCompiler(), pascalTraceAssemblyService);
        SourceDocument sourceDocument =
                new SourceDocument("invalid.pas", "program invalid; begin writeln(missing) end.");

        // Act
        CompilationOutcome outcome = pascalCompilationService.compile(sourceDocument);

        // Assert
        assertThat(outcome)
                .isInstanceOfSatisfying(
                        CompilationOutcome.Failure.class,
                        failure -> assertThat(failure.diagnostics())
                                .extracting(diagnostic -> diagnostic.code())
                                .containsExactly("SEMANTIC_ERROR"));
        verifyNoInteractions(pascalTraceAssemblyService);
    }

    @Test
    @DisplayName("Concurrent Pascal compilations produce the same trace with independent run state")
    void compilesConcurrentProgramsIndependently() throws Exception {
        // Arrange
        PascalCompilationService pascalCompilationService =
                new PascalCompilationService(new StupsPascalCompiler(), traceAssemblyService());
        SourceDocument sourceDocument =
                new SourceDocument("hello.pas", "program hello; begin writeln((1 + 1) * 2) end.");

        // Act
        List<CompilationOutcome> outcomes =
                ConcurrentCompilations.repeat(4, () -> pascalCompilationService.compile(sourceDocument));

        // Assert
        assertThat(outcomes).allSatisfy(outcome -> {
            assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
            assertThat(outcome)
                    .as("deterministic trace for each independent compilation")
                    .isEqualTo(outcomes.getFirst());
        });
    }
}
