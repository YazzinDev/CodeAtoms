package dev.yazzin.backend.shared.domain.model.diagnostic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Compiler diagnostic identifiers")
class CompilerDiagnosticTest {
    @Test
    @DisplayName("A diagnostic rejects a blank code")
    void rejectsBlankCode() {
        // Arrange
        String blankCode = " ";

        // Act
        Throwable failure = catchThrowable(() -> new CompilerDiagnostic(
                blankCode, DiagnosticCategory.SYNTAX, Optional.empty(), "Invalid program", Optional.empty()));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("code");
    }

    @Test
    @DisplayName("A diagnostic rejects a blank phase when one is supplied")
    void rejectsBlankPhase() {
        // Arrange
        Optional<String> blankPhase = Optional.of(" ");

        // Act
        Throwable failure = catchThrowable(() -> new CompilerDiagnostic(
                "INVALID_PROGRAM", DiagnosticCategory.SYNTAX, blankPhase, "Invalid program", Optional.empty()));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("phase");
    }
}
