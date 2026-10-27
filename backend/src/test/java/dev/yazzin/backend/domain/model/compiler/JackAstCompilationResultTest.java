package dev.yazzin.backend.domain.model.compiler;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationPhase;
import dev.yazzin.backend.domain.model.compiler.diagnostic.DiagnosticCode;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("JACK-to-AST compilation result ownership")
class JackAstCompilationResultTest {
    @Test
    @DisplayName("Success copies its class list and retains AST identity")
    void freezesSuccessfulProgram() {
        //Arrange
        ClassNode owner = new ClassNode("Empty", List.of(), List.of());
        List<ClassNode> classes = new ArrayList<>(List.of(owner));

        //Act
        JackAstCompilationResult.Success result = new JackAstCompilationResult.Success(classes);
        classes.clear();

        //Assert
        assertThat(result.classes()).singleElement().isSameAs(owner);
        assertThatThrownBy(() -> result.classes().clear()).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Failure copies its nonempty diagnostics and exposes an immutable list")
    void freezesDiagnostics() {
        //Arrange
        CompilationDiagnostic diagnostic = new CompilationDiagnostic(
                DiagnosticCode.MISSING_RETURN,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Missing return.",
                "Main.jack",
                Optional.empty(),
                1,
                1);
        List<CompilationDiagnostic> diagnostics = new ArrayList<>(List.of(diagnostic));

        //Act
        JackAstCompilationResult.Failure result = new JackAstCompilationResult.Failure(diagnostics);
        diagnostics.clear();

        //Assert
        assertThat(result.diagnostics()).singleElement().isSameAs(diagnostic);
        assertThatThrownBy(() -> result.diagnostics().clear()).isInstanceOf(UnsupportedOperationException.class);
        assertThatThrownBy(() -> new JackAstCompilationResult.Failure(List.of()))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
