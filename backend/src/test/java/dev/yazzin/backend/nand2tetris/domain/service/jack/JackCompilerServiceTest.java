package dev.yazzin.backend.nand2tetris.domain.service.jack;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("JACK service ends at the checked AST")
class JackCompilerServiceTest {
    @Test
    @DisplayName("Returns the compiler's AST result unchanged and passes the supplied observer")
    void returnsAstOnly() {
        // Arrange
        JackCompiler compiler = mock(JackCompiler.class);
        JackCompilerService service = new JackCompilerService(compiler);
        List<SourceDocument> sources = List.of(new SourceDocument("Main.jack", "class Main {}"));
        ClassNode classNode = new ClassNode("Main", List.of(), List.of());
        JackAstCompilationResult.Success expected = new JackAstCompilationResult.Success(List.of(classNode));
        CompilationObserver observer = mock(CompilationObserver.class);
        when(compiler.compile(sources, observer)).thenReturn(expected);

        // Act
        JackAstCompilationResult result = service.compile(sources, observer);

        // Assert
        assertThat(result).isSameAs(expected);
        verify(compiler).compile(same(sources), same(observer));
        verifyNoMoreInteractions(compiler);
    }

    @ParameterizedTest
    @ValueSource(strings = {"class Main {", "class Main { function int compute() { return missing; } }"})
    @DisplayName("Source errors remain JACK diagnostics without a combined VM result")
    void returnsSourceDiagnostics(String code) {
        // Arrange
        List<SourceDocument> sources = List.of(new SourceDocument("Main.jack", code));

        // Act
        JackAstCompilationResult result = CompilerTestFactory.jackCompiler().compile(sources, CompilationObserver.NONE);

        // Assert
        assertThat(result).isInstanceOf(JackAstCompilationResult.Failure.class);
        assertThat(((JackAstCompilationResult.Failure) result).diagnostics())
                .isNotEmpty()
                .allSatisfy(
                        diagnostic -> assertThat(diagnostic.sourceFileName()).isEqualTo("Main.jack"));
    }
}
