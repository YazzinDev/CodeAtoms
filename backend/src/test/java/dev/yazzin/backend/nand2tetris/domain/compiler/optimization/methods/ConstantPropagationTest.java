package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Propagating known local constants")
class ConstantPropagationTest {
    @ParameterizedTest
    @CsvSource({"'9 - 5', 4", "'32767 * 2', '(-2)'", "'7 / 2', 3", "'6 & 3', 2", "'4 | 1', 5"})
    @DisplayName("Propagation alone replaces the local read with its signed 16-bit value")
    void propagatesIntegerOperations(String expression, String expectedValue) {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = " + expression + "; return x;");

        // Act
        AstOptimizationStep step =
                new ConstantPropagation().propagateFirst(checkedClass).orElseThrow();
        String optimizedText = render(step.optimizedClassNode());

        // Assert
        assertThat(optimizedText).contains("let x = (" + expression + ");", "return " + expectedValue + ";");
    }

    @ParameterizedTest
    @CsvSource({
        "'2 = 2', true", "'2 = 3', false",
        "'2 < 3', true", "'3 < 3', false",
        "'3 > 2', true", "'2 > 2', false"
    })
    @DisplayName("Comparison results propagate as boolean keywords in conditions")
    void propagatesComparisons(String comparison, boolean expectedValue) {
        // Arrange
        ClassNode checkedClass = checkedClass("let b = " + comparison + "; if (b) { return 1; } return 0;");

        // Act
        AstOptimizationStep step =
                new ConstantPropagation().propagateFirst(checkedClass).orElseThrow();
        String optimizedText = render(step.optimizedClassNode());

        // Assert
        assertThat(optimizedText).contains("if (" + expectedValue + ")");
    }

    @Test
    @DisplayName("Negating an unknown argument invalidates the previous local constant")
    void invalidatesConstantAfterUnknownNegation() {
        // Arrange
        ClassNode checkedClass = checkedClass("let b = true; let b = ~flag; if (b) { return 1; } return 0;");

        // Act
        Optional<AstOptimizationStep> step = new ConstantPropagation().propagateFirst(checkedClass);

        // Assert
        assertThat(step).isEmpty();
    }

    @Test
    @DisplayName("Propagation and folding create separate ordered steps")
    void propagatesBeforeFolding() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = 5; let y = x + 3; return y;");

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(checkedClass), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE);
        List<String> states = result.steps().stream()
                .map(step -> render(step.optimizedClassNode()))
                .toList();

        // Assert
        assertThat(result.steps().getFirst().explanation())
                .isEqualTo("Replace 'x' with '5' because it has this value on every path to this point.");
        assertThat(result.steps())
                .extracting(AstOptimizationStep::rule)
                .startsWith(
                        OptimizationRule.CONSTANT_PROPAGATION,
                        OptimizationRule.CONSTANT_FOLDING,
                        OptimizationRule.CONSTANT_PROPAGATION);
        assertThat(states.get(0)).contains("let y = (5 + 3);");
        assertThat(states.get(1)).contains("let y = 8;");
        assertThat(states.get(2)).contains("return 8;");
    }

    @Test
    @DisplayName("Unassigned locals start at zero and overwritten values replace earlier constants")
    void handlesZeroInitializationAndOverwrites() {
        // Arrange
        ClassNode checkedClass = checkedClass("let y = x; let x = 2; let x = 7; return x;");

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(checkedClass), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE);
        List<String> states = result.steps().stream()
                .map(step -> render(step.optimizedClassNode()))
                .toList();

        // Assert
        assertThat(states).anySatisfy(state -> assertThat(state).contains("let y = 0;", "return 7;"));
    }

    @Test
    @DisplayName("Equal branch values propagate and conflicting branch values remain unknown")
    void mergesBranchValues() {
        // Arrange
        ClassNode equal = checkedClass("if (flag) { let x = 4; } else { let x = 4; } return x;");
        ClassNode conflicting = checkedClass("if (flag) { let x = 4; } else { let x = 5; } return x;");

        // Act
        Optional<AstOptimizationStep> equalStep = new ConstantPropagation().propagateFirst(equal);
        Optional<AstOptimizationStep> conflictingStep = new ConstantPropagation().propagateFirst(conflicting);

        String optimizedText = render(equalStep.orElseThrow().optimizedClassNode());

        // Assert
        assertThat(equalStep).isPresent();
        assertThat(optimizedText).contains("return 4;");
        assertThat(conflictingStep).isEmpty();
    }

    @Test
    @DisplayName("Loop-carried values become unknown at the condition and after the loop")
    void handlesLoopCarriedValues() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = 1; while (flag) { let x = x + 1; } return x;");

        // Act
        Optional<AstOptimizationStep> step = new ConstantPropagation().propagateFirst(checkedClass);

        // Assert
        assertThat(step).isEmpty();
    }

    @Test
    @DisplayName("Returning branches do not contribute values at the join")
    void ignoresPathsAfterReturn() {
        // Arrange
        ClassNode checkedClass = checkedClass("if (flag) { return 4; } else { let x = 3; } return x;");

        // Act
        Optional<AstOptimizationStep> step = new ConstantPropagation().propagateFirst(checkedClass);

        String optimizedText = render(step.orElseThrow().optimizedClassNode());

        // Assert
        assertThat(step).isPresent();
        assertThat(optimizedText).contains("return 3;");
    }

    @Test
    @DisplayName("Known local indexes are replaced without propagating array contents")
    void propagatesArrayIndexOnly() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = 2; let y = data[x]; return y;");

        // Act
        Optional<AstOptimizationStep> step = new ConstantPropagation().propagateFirst(checkedClass);

        String optimizedText = render(step.orElseThrow().optimizedClassNode());

        // Assert
        assertThat(step).isPresent();
        assertThat(optimizedText).contains("let y = data[2];", "return y;");
    }

    @Test
    @DisplayName("Call and array results remain unknown while later constants are propagated")
    void keepsCallsAndMemoryValuesUnknown() {
        // Arrange
        ClassNode checkedClass =
                checkedClass("let x = PropagationTemplate.value(); let y = data[0]; let x = 6; return x + y;");

        // Act
        Optional<AstOptimizationStep> step = new ConstantPropagation().propagateFirst(checkedClass);

        String optimizedText = render(step.orElseThrow().optimizedClassNode());

        // Assert
        assertThat(step).isPresent();
        assertThat(optimizedText)
                .contains("let x = PropagationTemplate.value();", "let y = data[0];", "return (6 + y);");
    }

    @Test
    @DisplayName("Signed minimum and boolean words use valid JACK constants")
    void preservesSignedAndBooleanValues() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = 32767 + 1; let b = true; if (b) { let y = x; } return y;");

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(checkedClass), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE);
        String rendered = render(result.finalClassNodes().getFirst());

        List<String> renderedSteps = result.steps().stream()
                .map(step -> render(step.optimizedClassNode()))
                .toList();

        // Assert
        assertThat(result.steps())
                .extracting(AstOptimizationStep::explanation)
                .contains(
                        "Replace 'b' with 'true' because it has this value on every path to this point.",
                        "Replace 'x' with '~32767' because it has this value on every path to this point.");
        assertThat(rendered).contains("return (~32767);").doesNotContain("if (");
        assertThat(renderedSteps)
                .anySatisfy(text -> assertThat(text).contains("let x = (~32767);", "let y = (~32767);"));
    }

    @Test
    @DisplayName("A zero divisor and a call-derived assignment do not become constants")
    void leavesUnsupportedValuesUnknown() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = 1 / 0; let y = PropagationTemplate.value(); return x + y;");

        // Act
        Optional<AstOptimizationStep> step = new ConstantPropagation().propagateFirst(checkedClass);

        // Assert
        assertThat(step).isEmpty();
    }

    /** Compiles source through semantic analysis to share declaration symbols with reads. */
    private ClassNode checkedClass(String statements) {
        String sourceCode = JackSourceTestFactory.optimizationProgram(
                        "constant-propagation", "PropagationTemplate.jack")
                .sourceCode()
                .replace("return 0; // TEST_STATEMENTS", statements);
        SourceDocument source = new SourceDocument("PropagationTemplate.jack", sourceCode);
        JackAstCompilationResult.Success result = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);
        return result.classes().getFirst();
    }

    /** Renders the actual optimized AST for readable assertions. */
    private String render(ClassNode classNodeToRender) {
        return new JackTextRenderingService().render(classNodeToRender).text();
    }
}
