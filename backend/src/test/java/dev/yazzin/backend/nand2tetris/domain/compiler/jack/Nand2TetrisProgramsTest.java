package dev.yazzin.backend.nand2tetris.domain.compiler.jack;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Official Nand2Tetris Project 11 programs")
class Nand2TetrisProgramsTest {
    private final JackCompiler astCompiler =
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());

    @ParameterizedTest
    @CsvSource({
        "Seven, Main.jack",
        "ConvertToBin, Main.jack",
        "Average, Main.jack",
        "ComplexArrays, Main.jack",
        "Square, Main.jack Square.jack SquareGame.jack",
        "Pong, Main.jack Ball.jack Bat.jack PongGame.jack"
    })
    @DisplayName("Every source in the official program reaches a checked AST")
    void compilesOfficialProgram(String program, String sourceFileNames) {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, sourceFileNames.split(" "));
        List<String> expectedClassNames = sources.stream()
                .map(source -> source.sourceFileName().replace(".jack", ""))
                .toList();

        // Act
        JackAstCompilationResult result = astCompiler.compile(sources, CompilationObserver.NONE);

        // Assert
        assertThat(result)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Success.class,
                        success -> assertThat(success.classes())
                                .extracting(ClassNode::name)
                                .containsExactlyElementsOf(expectedClassNames));
    }
}
