package dev.yazzin.backend.domain.model.nand2tetris.diagnostic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("CompilationDiagnostic text and coordinate validation")
class CompilationDiagnosticTest {
    private static final CompilationDiagnostic DIAGNOSTIC = new CompilationDiagnostic(
            DiagnosticCode.SYNTAX_ERROR,
            CompilationPhase.PARSING,
            "Expected a token",
            "Main.jack",
            Optional.empty(),
            1,
            1);

    @ParameterizedTest
    @CsvSource(
            value = {"''|Main.jack", "message|''"},
            delimiter = '|')
    @DisplayName("Diagnostics reject blank messages and document names during construction")
    void rejectsBlankDiagnosticText(String message, String sourceFileName) {
        // Arrange
        CompilationDiagnostic template = DIAGNOSTIC;

        // Act
        Throwable failure = catchThrowable(() -> new CompilationDiagnostic(
                template.code(),
                template.phase(),
                message,
                sourceFileName,
                template.range(),
                template.line(),
                template.column()));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest
    @CsvSource({"0, 1", "-1, 1", "1, 0", "1, -1"})
    @DisplayName("CompilationDiagnostic requires positive lines and columns")
    void rejectsInvalidSourceCoordinates(int line, int column) {
        // Arrange
        CompilationDiagnostic template = DIAGNOSTIC;

        // Act
        Throwable diagnosticFailure = catchThrowable(() -> new CompilationDiagnostic(
                template.code(),
                template.phase(),
                template.message(),
                template.sourceFileName(),
                template.range(),
                line,
                column));

        // Assert
        assertThat(diagnosticFailure).isInstanceOf(IllegalArgumentException.class);
    }
}
