package dev.yazzin.backend.domain.service.optimization;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Eliminating unreachable JACK control flow")
class DeadCodeEliminationTest {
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
        //Arrange
        ClassNode checkedClass = checkedClass(statement);

        //Act
        AstOptimizationResult result =
                new AstOptimizationService().optimize(List.of(checkedClass), CompilationObserver.NONE);
        String rendered = new JackTextRenderingService()
                .render(result.optimizedClassNodes().getFirst())
                .text();

        //Assert
        assertThat(result.steps()).hasSize(1);
        assertThat(result.steps().getFirst().rule()).isEqualTo(OptimizationRule.UNREACHABLE_CODE_ELIMINATION);
        assertThat(rendered).contains(firstExpected, secondExpected).doesNotContain("if (", "while (");
        assertThat(rendered.indexOf(firstExpected)).isLessThan(rendered.indexOf(secondExpected));
    }

    @Test
    @DisplayName("Conditions with calls or variables and true loops remain in the AST")
    void preservesUnknownConditionsAndTrueLoops() {
        //Arrange
        ClassNode checkedClass = checkedClass("let x = Example.condition(); if (x) { let x = 1; } "
                + "if (Example.condition()) { let x = 2; } while (true) { let x = 3; }");

        //Act
        AstOptimizationResult result =
                new AstOptimizationService().optimize(List.of(checkedClass), CompilationObserver.NONE);

        //Assert
        assertThat(result.steps()).isEmpty();
        assertThat(result.optimizedClassNodes().getFirst()).isSameAs(checkedClass);
    }

    @Test
    @DisplayName("Constant folding precedes branch removal as three independent steps")
    void foldsConditionBeforeRemovingConditional() {
        //Arrange
        ClassNode checkedClass = checkedClass("if ((2 + 1) = 3) { let x = 7; } else { let x = 9; }");

        //Act
        AstOptimizationResult result =
                new AstOptimizationService().optimize(List.of(checkedClass), CompilationObserver.NONE);
        List<String> states = result.steps().stream()
                .map(step -> new JackTextRenderingService()
                        .render(step.optimizedClassNode())
                        .text())
                .toList();

        //Assert
        assertThat(result.steps())
                .extracting(step -> step.rule())
                .containsExactly(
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
        //Arrange
        SourceDocument source = new SourceDocument("Example.jack", """
                class Example { function void run() { if (false) { let missing = 1; } return; } }
                """);

        //Act
        JackAstCompilationResult result =
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);

        //Assert
        assertThat(result).isInstanceOf(JackAstCompilationResult.Failure.class);
    }

    /** Parses a complete class so each test starts from the same checked JACK-to-AST path. */
    private ClassNode checkedClass(String statement) {
        String sourceCode = "class Example { function void run() { var int x; " + statement
                + " return; } function boolean condition() { return true; } }";
        SourceDocument source = new SourceDocument("Example.jack", sourceCode);
        JackAstCompilationResult.Success result = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);
        return result.classes().getFirst();
    }
}
