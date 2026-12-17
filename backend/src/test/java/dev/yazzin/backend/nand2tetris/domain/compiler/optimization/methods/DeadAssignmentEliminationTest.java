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
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Eliminating dead local assignments")
class DeadAssignmentEliminationTest {
    @Test
    @DisplayName("An overwritten local assignment is removed as one step")
    void removesOverwrittenAssignment() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = 5; let x = 7; return x;");

        // Act
        AstOptimizationStep step =
                new DeadAssignmentElimination().eliminateFirst(checkedClass).orElseThrow();

        String optimizedText = render(step.optimizedClassNode());

        String originalTextAfterOptimization = render(checkedClass);

        // Assert
        assertThat(step.rule()).isEqualTo(OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION);
        assertThat(step.explanation())
                .isEqualTo("Remove the assignment to 'x' because the assigned value is never read "
                        + "and the expression can be safely discarded.");
        assertThat(step.rewrite().replacementNodes()).isEmpty();
        assertThat(optimizedText).doesNotContain("let x = 5;").contains("let x = 7;", "return x;");
        assertThat(originalTextAfterOptimization).contains("let x = 5;");
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "let x = input; if (flag) { return x; } return 0;",
                "let x = input; while (flag) { do DeadAssignment.consume(x); let x = input; } return 0;",
                "let data = source; let data[0] = input; return 0;",
                "let data = source; return data[0];",
                "let i = input; let source[i] = input; return 0;",
                "let obj = receiver; do obj.work(input); return 0;",
                "let x = input; do DeadAssignment.consume(x); return 0;",
                "let x = input; if (x) { return 1; } return 0;"
            })
    @DisplayName("Values used by conditions, loops, arrays and calls remain live")
    void preservesLiveAssignments(String statements) {
        // Arrange
        ClassNode checkedClass = checkedClass(statements);

        // Act
        Optional<AstOptimizationStep> step = new DeadAssignmentElimination().eliminateFirst(checkedClass);

        // Assert
        assertThat(step).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "let x = DeadAssignment.value(); return 0;",
                "let x = source[input]; return 0;",
                "let x = source[DeadAssignment.value()]; return 0;",
                "let x = source[1 / 0]; return 0;",
                "let x = input * DeadAssignment.value(); return 0;",
                "let x = input / 0; return 0;",
                "let x = input / (-0); return 0;",
                "let x = input / input; return 0;",
                "let x = DeadAssignment.value() / 2; return 0;",
                "let x = DeadAssignment.value() + 1; return 0;",
                "let text = \"hello\"; return 0;",
                "let shared = 4; return 0;"
            })
    @DisplayName("Potential effects and nonlocal writes are preserved")
    void preservesEffectsAndNonlocalWrites(String statements) {
        // Arrange
        ClassNode checkedClass = checkedClass(statements);

        // Act
        Optional<AstOptimizationStep> step = new DeadAssignmentElimination().eliminateFirst(checkedClass);

        // Assert
        assertThat(step).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "let x = source[0]; return 0;",
                "let x = source[1 + 2]; return 0;",
                "let x = source[4 / 2]; return 0;",
                "let x = input * input; return 0;",
                "let x = (input + 1) * (input - 1); return 0;",
                "let x = input / 2; return 0;",
                "let x = input / (-2); return 0;",
                "let x = input / (~0); return 0;"
            })
    @DisplayName("Dead constant-index reads and safe arithmetic can be removed")
    void removesDiscardableReadsAndArithmetic(String statements) {
        // Arrange
        ClassNode checkedClass = checkedClass(statements);

        // Act
        AstOptimizationStep step =
                new DeadAssignmentElimination().eliminateFirst(checkedClass).orElseThrow();

        String optimizedText = render(step.optimizedClassNode());

        // Assert
        assertThat(step.rule()).isEqualTo(OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION);
        assertThat(optimizedText).doesNotContain("let x =").contains("return 0;");
    }

    @Test
    @DisplayName("Constant folding exposes a nonzero divisor before assignment elimination")
    void foldsDivisorBeforeRemovingAssignment() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = input / (1 + 1); return 0;");

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(
                        List.of(checkedClass),
                        EnumSet.of(OptimizationRule.CONSTANT_FOLDING, OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION),
                        CompilationObserver.NONE);

        String optimizedText = render(result.finalClassNodes().getFirst());

        // Assert
        assertThat(result.steps())
                .extracting(AstOptimizationStep::rule)
                .containsExactly(OptimizationRule.CONSTANT_FOLDING, OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION);
        assertThat(optimizedText).doesNotContain("let x =");
    }

    @Test
    @DisplayName("Field writes remain observable")
    void preservesFieldWrites() {
        // Arrange
        String source = JackSourceTestFactory.optimizationProgram("dead-assignment", "FieldExample.jack")
                .sourceCode();
        JackAstCompilationResult.Success result = (JackAstCompilationResult.Success) CompilerTestFactory.jackCompiler()
                .compile(List.of(new SourceDocument("Example.jack", source)), CompilationObserver.NONE);

        // Act
        Optional<AstOptimizationStep> step =
                new DeadAssignmentElimination().eliminateFirst(result.classes().getFirst());

        // Assert
        assertThat(step).isEmpty();
    }

    @Test
    @DisplayName("The scheduler repeats elimination after other optimizations")
    void removesDeadAssignmentChain() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = input; let y = x; return 0;");

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(
                        List.of(checkedClass),
                        EnumSet.of(OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION),
                        CompilationObserver.NONE);

        String optimizedText = render(result.finalClassNodes().getFirst());

        // Assert
        assertThat(result.steps())
                .extracting(AstOptimizationStep::rule)
                .containsExactly(
                        OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION, OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION);
        assertThat(optimizedText).doesNotContain("let x =", "let y =");
    }

    /** Compiles a subroutine with local, argument and class variables. */
    private ClassNode checkedClass(String statements) {
        String source = JackSourceTestFactory.optimizationProgram("dead-assignment", "DeadAssignment.jack")
                .sourceCode()
                .replace("return 0; // TEST_STATEMENTS", statements);
        JackAstCompilationResult result = CompilerTestFactory.jackCompiler()
                .compile(List.of(new SourceDocument("DeadAssignment.jack", source)), CompilationObserver.NONE);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return ((JackAstCompilationResult.Success) result).classes().getFirst();
    }

    /** Renders the optimized class for source-level assertions. */
    private String render(ClassNode classNodeToRender) {
        return new JackTextRenderingService().render(classNodeToRender).text();
    }
}
