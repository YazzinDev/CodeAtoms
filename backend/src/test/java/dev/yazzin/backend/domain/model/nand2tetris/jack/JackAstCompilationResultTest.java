package dev.yazzin.backend.domain.model.nand2tetris.jack;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.CompilationPhase;
import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.DiagnosticCode;
import dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes.ClassNode;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("JACK-to-AST compilation result ownership")
class JackAstCompilationResultTest {
    @Test
    @DisplayName("JackAstCompilationResult.Success copies the class list while preserving node identity")
    void freezesSuccessfulProgram() {
        // Arrange
        ClassNode owner = new ClassNode("Empty", List.of(), List.of());
        List<ClassNode> classes = new ArrayList<>(List.of(owner));

        // Act
        JackAstCompilationResult.Success result = new JackAstCompilationResult.Success(classes);
        classes.clear();

        Throwable classesMutationFailure = catchThrowable(() -> result.classes().clear());

        // Assert
        assertThat(result.classes()).singleElement().isSameAs(owner);
        assertThat(classesMutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("JackAstCompilationResult.Failure copies diagnostics and exposes an immutable list")
    void freezesDiagnostics() {
        // Arrange
        CompilationDiagnostic diagnostic = new CompilationDiagnostic(
                DiagnosticCode.MISSING_RETURN,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Missing return.",
                "Main.jack",
                Optional.empty(),
                1,
                1);
        List<CompilationDiagnostic> diagnostics = new ArrayList<>(List.of(diagnostic));

        // Act
        JackAstCompilationResult.Failure result = new JackAstCompilationResult.Failure(diagnostics);
        diagnostics.clear();

        Throwable diagnosticsMutationFailure =
                catchThrowable(() -> result.diagnostics().clear());

        // Assert
        assertThat(result.diagnostics()).singleElement().isSameAs(diagnostic);
        assertThat(diagnosticsMutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("A compilation failure requires at least one diagnostic")
    void rejectsFailureWithoutDiagnostics() {
        // Arrange
        List<CompilationDiagnostic> emptyDiagnostics = List.of();

        // Act
        Throwable failure = catchThrowable(() -> new JackAstCompilationResult.Failure(emptyDiagnostics));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("A compilation success requires a class list")
    void rejectsSuccessWithoutClasses() {
        // Arrange
        List<ClassNode> missingClasses = null;

        // Act
        Throwable failure = catchThrowable(() -> new JackAstCompilationResult.Success(missingClasses));

        // Assert
        assertThat(failure).isInstanceOf(NullPointerException.class);
    }
}
