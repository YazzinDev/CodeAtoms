package dev.yazzin.backend.pascal.domain.compiler;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.pascal.domain.model.PascalCompilationResult;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationTraceObserver;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Pascal semantic diagnostics")
class StupsPascalCompilerTest {
    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            quoteCharacter = '"',
            value = {
                "missing() | missing | Function 'missing' has not been declared.",
                "writeln(sum(1)) | sum | Function 'sum' expects 2 arguments, but got 1.",
                "sum(1, true) | true | Argument 2 mismatch: Can't pass BOOLEAN to parameter of type INTEGER.",
                "if 42 then writeln(1) | 42 | If condition must be of type BOOLEAN, got INTEGER.",
                "while 2.5 do writeln(1) | 2.5 | While condition must be of type BOOLEAN, got DOUBLE.",
                "missing := 1 | missing | Variable 'missing' has not been declared.",
                "x := true | := | Type mismatch: Can't assign BOOLEAN to variable of type INTEGER.",
                "writeln(1 or false) | or | Operation not supported for types INTEGER and BOOLEAN.",
                "writeln(2.5 mod 2) | mod | Operation not supported for types DOUBLE and INTEGER.",
                "writeln('a' < 'b') | < | Operation not supported for types STRING and STRING.",
                "writeln(not 2) | not | Operation 'not' not supported for type INTEGER.",
                "if -(missing + 1) * 2 > 3 then x := 1 | missing | Variable 'missing' used but not declared."
            })
    @DisplayName("An invalid statement reports one semantic error at the offending token")
    void locatesStatementError(String statement, String token, String expectedMessage) {
        // Arrange
        String template = readLfText("/pascal/diagnostics/example.pas");
        String sourceCode = template.replace("// TEST_STATEMENT", statement);
        SourceDocument source = new SourceDocument("example.pas", sourceCode);
        int tokenInStatement = statement.indexOf(token);
        int tokenOffset = sourceCode.indexOf(statement) + tokenInStatement;
        SourceSpan expectedSpan = new SourceSpan(tokenOffset, tokenOffset + token.length() - 1);
        SourcePosition expectedPosition = new SourcePosition(6, tokenInStatement + 1);

        // Act
        PascalCompilationResult result =
                new StupsPascalCompiler().compile(source, new PascalCompilationTraceObserver());

        // Assert
        assertThat(result).isInstanceOf(PascalCompilationResult.Failure.class);
        PascalCompilationResult.Failure failure = (PascalCompilationResult.Failure) result;
        assertThat(failure.diagnostics()).hasSize(1);
        CompilerDiagnostic diagnostic = failure.diagnostics().getFirst();
        assertThat(diagnostic.code()).isEqualTo("SEMANTIC_ERROR");
        assertThat(diagnostic.message()).isEqualTo(expectedMessage);
        DiagnosticLocation location = diagnostic.location().orElseThrow();
        assertThat(location.range()).contains(expectedSpan);
        assertThat(location.position()).contains(expectedPosition);
    }

    @Test
    @DisplayName("Declaration errors and a missing function result are reported in source order")
    void reportsIndependentDeclarationErrors() {
        // Arrange
        String sourceCode = readLfText("/pascal/diagnostics/declarations.pas");
        SourceDocument source = new SourceDocument("declarations.pas", sourceCode);

        // Act
        PascalCompilationResult result =
                new StupsPascalCompiler().compile(source, new PascalCompilationTraceObserver());

        // Assert
        assertThat(result)
                .isInstanceOfSatisfying(
                        PascalCompilationResult.Failure.class,
                        failure -> assertThat(failure.diagnostics())
                                .extracting(CompilerDiagnostic::message)
                                .containsExactly(
                                        "Can't assign BOOLEAN to variable 'x' of type INTEGER.",
                                        "Variable 'x' is already defined.",
                                        "Function 'choose' must assign a return value on all paths."));
    }
}
