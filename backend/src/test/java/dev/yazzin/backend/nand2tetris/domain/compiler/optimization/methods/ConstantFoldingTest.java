package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Constant folding of JACK expressions")
class ConstantFoldingTest {
    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            quoteCharacter = '"',
            value = {
                "2 + 3 | Evaluate '2 + 3' at compile time. The result is '5'.",
                "~true | Evaluate '~true' at compile time. The result is 'false'.",
                "(-5) + 2 | Evaluate '(-5) + 2' at compile time. The result is '-3'.",
                "32767 + 1 | Evaluate '32767 + 1' at compile time. The result wraps to '-32768' due to 16-bit overflow.",
                "32767 * 2 | Evaluate '32767 * 2' at compile time. The result wraps to '-2' due to 16-bit overflow."
            })
    @DisplayName("Folding explains the operation, its result and any signed 16-bit overflow")
    void explainsFoldedExpression(String expression, String expectedExplanation) {
        // Arrange
        ClassNode checkedClass = checkedClass(expression);

        // Act
        String explanation =
                new ConstantFolding().foldFirst(checkedClass).orElseThrow().explanation();

        // Assert
        assertThat(explanation).isEqualTo(expectedExplanation);
    }

    @ParameterizedTest
    @CsvSource({
        "'2 + 3', '5'",
        "'7 - 3', '4'",
        "'3 * 4', '12'",
        "'7 / 2', '3'",
        "'6 & 3', '2'",
        "'4 | 1', '5'",
        "'2 < 3', 'true'",
        "'2 > 3', 'false'",
        "'2 = 2', 'true'"
    })
    @DisplayName("Integer operations with representable results become constants")
    void foldsIntegerOperations(String expression, String expected) {
        // Arrange
        ClassNode checkedClass = checkedClass(expression);

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(checkedClass), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE);
        String rendered = new JackTextRenderingService()
                .render(result.finalClassNodes().getFirst())
                .text();

        // Assert
        assertThat(result.steps()).hasSize(1);
        assertThat(rendered).contains("return " + expected + ";");
    }

    @ParameterizedTest
    @CsvSource({
        "'true & true', 'true'", "'true & false', 'false'", "'false & true', 'false'", "'false & false', 'false'",
        "'true | true', 'true'", "'true | false', 'true'", "'false | true', 'true'", "'false | false', 'false'",
        "'true = true', 'true'", "'true = false', 'false'", "'false = true', 'false'", "'false = false', 'true'",
        "'~true', 'false'", "'~false', 'true'"
    })
    @DisplayName("Boolean keywords fold using JACK bitwise and equality semantics")
    void foldsBooleanOperations(String expression, String expected) {
        // Arrange
        ClassNode checkedClass = checkedClass(expression);

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(checkedClass), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE);
        String rendered = new JackTextRenderingService()
                .render(result.finalClassNodes().getFirst())
                .text();

        // Assert
        assertThat(result.steps()).hasSize(1);
        assertThat(rendered).contains("return " + expected + ";");
    }

    @ParameterizedTest
    @CsvSource({
        "'0 - 1', '(-1)'",
        "'32767 + 1', '(~32767)'",
        "'(~32767) - 1', '32767'",
        "'(~32767) + 1', '(-32767)'",
        "'32767 * 2', '(-2)'",
        "'(-5) + 2', '(-3)'",
        "'~0', '(-1)'",
        "'~(-1)', '0'",
        "'-(-5)', '5'",
        "'-(~32767)', '(~32767)'",
        "'(-5) / 2', '(-2)'",
        "'(~32767) / (-1)', '(~32767)'",
        "'(-5) < 2', 'true'",
        "'(~32767) > 0', 'false'",
        "'(-1) & 5', '5'"
    })
    @DisplayName("Signed constant operations produce valid JACK expressions with 16-bit results")
    void foldsSignedWordOperations(String expression, String expected) {
        // Arrange
        ClassNode checkedClass = checkedClass(expression);

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(checkedClass), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE);
        ClassNode optimizedClassNode = result.finalClassNodes().getFirst();
        String rendered =
                new JackTextRenderingService().render(optimizedClassNode).text();

        JackAstCompilationResult.Success reparsed =
                (JackAstCompilationResult.Success) CompilerTestFactory.jackCompiler()
                        .compile(List.of(new SourceDocument("Example.jack", rendered)), CompilationObserver.NONE);

        // Assert
        assertThat(result.steps()).hasSize(1);
        assertThat(rendered).contains("return " + expected + ";");

        assertThat(reparsed.classes().getFirst()).isEqualTo(optimizedClassNode);
    }

    @ParameterizedTest
    @CsvSource({"'1 / 0'", "'true & 1'", "'null = null'", "'(-5)'", "'(~32767)'"})
    @DisplayName("Expressions outside the supported folding rules keep their original AST")
    void keepsUnsafeExpressions(String expression) {
        // Arrange
        ClassNode checkedClass = checkedClass(expression);

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(checkedClass), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE);

        // Assert
        assertThat(result.steps()).isEmpty();
        assertThat(result.finalClassNodes().getFirst()).isSameAs(checkedClass);
    }

    @ParameterizedTest
    @CsvSource({"'2 * 3', '6', 1", "'6 / 3', '2', 1", "'1 / 0', '(1 / 0)', 0"})
    @DisplayName("A supplied Math class follows the same constant folding rules")
    void foldsWithCustomMath(String expression, String expected, int expectedSteps) {
        // Arrange
        ClassNode checkedClass = checkedClass(expression);
        ClassNode customMath = new ClassNode("Math", List.of(), List.of());

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(
                        List.of(checkedClass, customMath),
                        EnumSet.allOf(OptimizationRule.class),
                        CompilationObserver.NONE);
        String rendered = new JackTextRenderingService()
                .render(result.finalClassNodes().getFirst())
                .text();

        // Assert
        assertThat(result.steps()).hasSize(expectedSteps);
        assertThat(rendered).contains("return " + expected + ";");
        assertThat(result.finalClassNodes().getLast()).isSameAs(customMath);
    }

    /** Parses a checked expression in a function so tests exercise the same AST shape as compilation. */
    private ClassNode checkedClass(String expression) {
        SourceDocument source = new SourceDocument(
                "Example.jack", "class Example { function int value() { return " + expression + "; } }");
        JackAstCompilationResult.Success result = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);
        return result.classes().getFirst();
    }
}
