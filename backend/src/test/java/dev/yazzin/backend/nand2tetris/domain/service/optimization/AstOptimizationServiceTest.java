package dev.yazzin.backend.nand2tetris.domain.service.optimization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("AST optimization stage without transformations")
class AstOptimizationServiceTest {
    private final AstOptimizationService astOptimizationService = new AstOptimizationService();

    @Test
    @DisplayName("An unchanged run preserves class identity and order in its final AST state")
    void preservesClassesAndReportsUnchangedOptimization() {
        // Arrange
        ClassNode mainClass = new ClassNode("Main", List.of(), List.of());
        ClassNode helperClass = new ClassNode("Helper", List.of(), List.of());
        List<ClassNode> checkedClassNodes = new ArrayList<>(List.of(mainClass, helperClass));
        CompilationObserver compilationObserver = mock(CompilationObserver.class);

        // Act
        AstOptimizationResult optimizationResult = astOptimizationService.optimize(
                checkedClassNodes, EnumSet.allOf(OptimizationRule.class), compilationObserver);
        checkedClassNodes.clear();

        // Assert
        assertThat(optimizationResult.finalClassNodes()).containsExactly(mainClass, helperClass);
        assertThat(optimizationResult.finalClassNodes().getFirst()).isSameAs(mainClass);
        assertThat(optimizationResult.finalClassNodes().getLast()).isSameAs(helperClass);
        assertThat(optimizationResult.originalClassNodes()).containsExactly(mainClass, helperClass);
        assertThat(optimizationResult.steps()).isEmpty();
        verify(compilationObserver).unchangedAstOptimizationObserved();
        verifyNoMoreInteractions(compilationObserver);
    }
}
