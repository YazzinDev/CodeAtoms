package dev.yazzin.backend.nand2tetris.application.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.nand2tetris.application.model.CompilationOutcome.Success;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationPhase;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Application outcomes separate complete traces from compiler failures")
class CompilationOutcomeTest {
    @Test
    @DisplayName("CompilationOutcome.Success requires a compilation trace")
    void rejectsSuccessWithoutTrace() {
        // Arrange
        CompilationTrace missingTrace = null;

        // Act
        Throwable failure = catchThrowable(() -> new Success(missingTrace, List.of()));

        // Assert
        assertThat(failure).isInstanceOf(NullPointerException.class).hasMessageContaining("trace");
    }

    @Test
    @DisplayName("CompilationOutcome.Failure requires a diagnostic list")
    void rejectsFailureWithoutDiagnostics() {
        // Arrange
        List<CompilationDiagnostic> diagnostics = List.of();

        // Act
        Throwable failure = catchThrowable(() -> new Failure(diagnostics));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("diagnostics");
    }

    @Test
    @DisplayName("CompilationOutcome.Failure copies its diagnostics and exposes an immutable list")
    void copiesFailureDiagnostics() {
        // Arrange
        List<CompilationDiagnostic> expected = List.of(new CompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "Expected a class declaration",
                "Empty.jack",
                Optional.empty(),
                1,
                1));
        List<CompilationDiagnostic> mutableDiagnostics = new ArrayList<>(expected);
        Failure outcome = new Failure(mutableDiagnostics);

        // Act
        mutableDiagnostics.clear();
        Throwable mutationFailure = catchThrowable(() -> outcome.diagnostics().clear());

        // Assert
        assertThat(outcome.diagnostics()).containsExactlyElementsOf(expected);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
