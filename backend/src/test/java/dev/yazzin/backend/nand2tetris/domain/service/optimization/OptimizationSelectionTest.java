package dev.yazzin.backend.nand2tetris.domain.service.optimization;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

@DisplayName("Selected optimization rules")
class OptimizationSelectionTest {
    @ParameterizedTest
    @EnumSource(OptimizationRule.class)
    @DisplayName("Each rule can run independently without enabling other rules")
    void runsOnlySelectedRule(OptimizationRule selectedRule) {
        // Arrange
        ClassNode originalClassNode = checkedClass();

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(originalClassNode), Set.of(selectedRule), CompilationObserver.NONE);

        // Assert
        assertThat(result.steps())
                .isNotEmpty()
                .allSatisfy(step -> assertThat(step.rule()).isEqualTo(selectedRule));
    }

    @Test
    @DisplayName("An empty selection preserves the original AST and creates no steps")
    void disablesAllRules() {
        // Arrange
        ClassNode originalClassNode = checkedClass();

        // Act
        AstOptimizationResult result =
                new AstOptimizationService().optimize(List.of(originalClassNode), Set.of(), CompilationObserver.NONE);

        // Assert
        assertThat(result.steps()).isEmpty();
        assertThat(result.finalClassNodes().getFirst()).isSameAs(originalClassNode);
    }

    @Test
    @DisplayName("Rule priority is independent of selection order and restarts after propagation")
    void retainsRulePriority() {
        // Arrange
        ClassNode originalClassNode = checkedClass();
        List<OptimizationRule> forwardRules =
                List.of(OptimizationRule.CONSTANT_FOLDING, OptimizationRule.CONSTANT_PROPAGATION);
        List<OptimizationRule> reverseRules =
                List.of(OptimizationRule.CONSTANT_PROPAGATION, OptimizationRule.CONSTANT_FOLDING);
        AstOptimizationService optimizer = new AstOptimizationService();

        // Act
        AstOptimizationResult forward = optimizer.optimize(
                List.of(originalClassNode), new LinkedHashSet<>(forwardRules), CompilationObserver.NONE);
        AstOptimizationResult reverse = optimizer.optimize(
                List.of(originalClassNode), new LinkedHashSet<>(reverseRules), CompilationObserver.NONE);

        String renderedFinalState = new JackTextRenderingService()
                .render(forward.finalClassNodes().getFirst())
                .text();

        // Assert
        assertThat(forward.steps())
                .extracting(step -> step.rule())
                .containsExactlyElementsOf(
                        reverse.steps().stream().map(step -> step.rule()).toList());
        assertThat(forward.steps().getFirst().rule()).isEqualTo(OptimizationRule.CONSTANT_FOLDING);
        assertThat(renderedFinalState).contains("return 6;");
    }

    /** One checked class supplies an independent opportunity for every supported rule. */
    private ClassNode checkedClass() {
        SourceDocument source = new SourceDocument("Example.jack", """
                class Example {
                    function int value() {
                        var int x, unused, unreferenced;
                        let x = 2 + 3;
                        let unused = 4;
                        if (false) { let unused = 7; }
                        return x + 1;
                    }
                }
                """);
        JackAstCompilationResult.Success result = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);
        return result.classes().getFirst();
    }
}
