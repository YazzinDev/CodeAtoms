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

@DisplayName("Eliminating unreachable JACK control flow")
class UnreachableCodeEliminationTest {
    @ParameterizedTest
    @CsvSource({
        "'if (true) {} else {}', 'The condition is always true. Keep the then branch and remove the unreachable else branch.'",
        "'if (false) {} else {}', 'The condition is always false. Keep the else branch and remove the unreachable then branch.'",
        "'if (true) { let x = 1; }', 'Replace the if statement with its body because its condition is always true.'",
        "'if (false) {}', 'Remove the if statement because its condition is always false.'",
        "'while (0) {}', 'Remove the while loop because its condition is always false and its body never runs.'"
    })
    @DisplayName("Explanations distinguish constant branches with and without an else block and false loops")
    void explainsControlFlowChange(String statement, String expectedExplanation) {
        // Arrange
        ClassNode checkedClass = checkedClass(statement);

        // Act
        AstOptimizationStep step =
                new UnreachableCodeElimination().eliminateFirst(checkedClass).orElseThrow();

        // Assert
        assertThat(step.explanation()).isEqualTo(expectedExplanation);
    }

    @ParameterizedTest
    @CsvSource({
        "'if (true) { let x = 1; let x = 2; } else { let x = 3; }', 'let x = 1;', 'let x = 2;'",
        "'if (false) { let x = 1; } else { let x = 2; let x = 3; }', 'let x = 2;', 'let x = 3;'",
        "'if (1) { let x = 1; } else { let x = 2; }', 'let x = 1;', 'return;'",
        "'if (0) { let x = 1; } else { let x = 2; }', 'let x = 2;', 'return;'",
        "'if ((~32767)) { let x = 1; } else { let x = 2; }', 'let x = 1;', 'return;'",
        "'if (false) { let x = 1; }', 'var int x;', 'return;'",
        "'while (false) { let x = 1; }', 'var int x;', 'return;'",
        "'while (0) { let x = 1; }', 'var int x;', 'return;'",
        "'if (true) {} else { let x = 1; }', 'var int x;', 'return;'"
    })
    @DisplayName("Constant branches retain the executed statements and false loops disappear")
    void removesUnreachableControlFlow(String statement, String firstExpected, String secondExpected) {
        // Arrange
        ClassNode checkedClass = checkedClass(statement);

        // Act
        AstOptimizationStep step =
                new UnreachableCodeElimination().eliminateFirst(checkedClass).orElseThrow();
        String rendered =
                new JackTextRenderingService().render(step.optimizedClassNode()).text();

        // Assert
        assertThat(step.rule()).isEqualTo(OptimizationRule.UNREACHABLE_CODE_ELIMINATION);
        assertThat(rendered).contains(firstExpected, secondExpected).doesNotContain("if (", "while (");
        assertThat(rendered.indexOf(firstExpected)).isLessThan(rendered.indexOf(secondExpected));
    }

    @Test
    @DisplayName("Conditions with calls or variables and true loops remain in the AST")
    void preservesUnknownConditionsAndTrueLoops() {
        // Arrange
        ClassNode checkedClass = checkedClass("let x = ControlFlowTemplate.condition(); if (x) { let x = 1; } "
                + "if (ControlFlowTemplate.condition()) { let x = 2; } while (true) { let x = 3; }");

        // Act
        Optional<AstOptimizationStep> step = new UnreachableCodeElimination().eliminateFirst(checkedClass);

        // Assert
        assertThat(step).isEmpty();
    }

    @Test
    @DisplayName("Constant folding precedes branch removal as three independent steps")
    void foldsConditionBeforeRemovingConditional() {
        // Arrange
        ClassNode checkedClass = checkedClass("if ((2 + 1) = 3) { let x = 7; } else { let x = 9; }");

        // Act
        AstOptimizationResult result = new AstOptimizationService()
                .optimize(List.of(checkedClass), EnumSet.allOf(OptimizationRule.class), CompilationObserver.NONE);
        List<String> states = result.steps().stream()
                .map(step -> new JackTextRenderingService()
                        .render(step.optimizedClassNode())
                        .text())
                .toList();

        // Assert
        assertThat(result.steps())
                .extracting(step -> step.rule())
                .startsWith(
                        OptimizationRule.CONSTANT_FOLDING,
                        OptimizationRule.CONSTANT_FOLDING,
                        OptimizationRule.UNREACHABLE_CODE_ELIMINATION);
        assertThat(states.get(0)).contains("if ((3 = 3))");
        assertThat(states.get(1)).contains("if (true)");
        assertThat(states.get(2)).contains("let x = 7;").doesNotContain("if (", "let x = 9;");
    }

    @Test
    @DisplayName("Invalid source is rejected before unreachable code can be removed")
    void rejectsInvalidUnreachableSource() {
        // Arrange
        SourceDocument source =
                JackSourceTestFactory.optimizationProgram("unreachable-control-flow", "InvalidExample.jack");

        // Act
        JackAstCompilationResult result =
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertThat(result).isInstanceOf(JackAstCompilationResult.Failure.class);
    }

    /** Parses a complete class so each test starts from the same checked JACK-to-AST path. */
    private ClassNode checkedClass(String statement) {
        String sourceCode = JackSourceTestFactory.optimizationProgram(
                        "unreachable-control-flow", "ControlFlowTemplate.jack")
                .sourceCode()
                .replace("return; // TEST_STATEMENTS", statement + " return;");
        SourceDocument source = new SourceDocument("ControlFlowTemplate.jack", sourceCode);
        JackAstCompilationResult.Success result = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);
        return result.classes().getFirst();
    }
}
