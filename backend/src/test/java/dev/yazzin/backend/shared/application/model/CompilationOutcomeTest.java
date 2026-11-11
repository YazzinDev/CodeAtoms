package dev.yazzin.backend.shared.application.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.shared.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.shared.application.model.CompilationOutcome.Success;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticCategory;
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
        List<CompilerDiagnostic> diagnostics = List.of();

        // Act
        Throwable failure = catchThrowable(() -> new Failure(diagnostics));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("diagnostics");
    }

    @Test
    @DisplayName("CompilationOutcome.Failure copies its diagnostics and exposes an immutable list")
    void copiesFailureDiagnostics() {
        // Arrange
        List<CompilerDiagnostic> expected = List.of(new CompilerDiagnostic(
                "SYNTAX_ERROR", DiagnosticCategory.SYNTAX, Optional.empty(), "Expected a program", Optional.empty()));
        List<CompilerDiagnostic> mutableDiagnostics = new ArrayList<>(expected);
        Failure outcome = new Failure(mutableDiagnostics);

        // Act
        mutableDiagnostics.clear();
        Throwable mutationFailure = catchThrowable(() -> outcome.diagnostics().clear());

        // Assert
        assertThat(outcome.diagnostics()).containsExactlyElementsOf(expected);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
