package dev.yazzin.backend.nand2tetris.domain.compiler.jack;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Complete Jack syntax, scopes and return flow")
class FullJackCompilationTest {
    private final JackCompiler compiler =
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());

    @Test
    @DisplayName("Class storage, parameters and locals retain their symbols and VM segment indices")
    void retainsScopedSymbolsAndReceivers() {
        // Arrange
        String source = """
        class Counter {
          static int instances, limit;
          field int value, padding;
          constructor Counter new(int initial) {
            let value = initial;
            let instances = instances + 1;
            return this;
          }
          method int add(int amount) {
            var int result;
            let result = value + amount;
            let value = result;
            return value;
          }
          method int twice(int amount) { return add(amount) + add(amount); }
          function int run() {
            var Counter counter;
            let counter = Counter.new(2);
            return counter.add(3);
          }
        }
        """;

        // Act
        JackAstCompilationResult compilationResult = compile(source);

        // Assert
        ClassNode owner = successfulClass(compilationResult);

        assertThat(owner.classDeclarations())
                .extracting(node -> node.variableSymbol().kind())
                .containsExactly(VariableKind.STATIC, VariableKind.STATIC, VariableKind.FIELD, VariableKind.FIELD);
        assertThat(owner.classDeclarations())
                .extracting(node -> node.variableSymbol().index())
                .containsExactly(0, 1, 0, 1);
        SubroutineNode constructor = owner.subroutines().get(0);
        SubroutineNode add = owner.subroutines().get(1);
        assertThat(constructor.subroutineSymbol().kind()).isEqualTo(SubroutineKind.CONSTRUCTOR);
        assertThat(constructor.parameters().getFirst().variableSymbol().index()).isZero();
        assertThat(add.parameters().getFirst().variableSymbol().index()).isEqualTo(1);
        assertThat(add.parameters().getFirst().variableSymbol().kind()).isEqualTo(VariableKind.ARGUMENT);
        assertThat(add.localDeclarations().getFirst().variableSymbol().index()).isZero();
        LetStatementNode assignment = (LetStatementNode) add.body().statements().getFirst();
        BinaryExpressionNode sum = (BinaryExpressionNode) assignment.assignedExpression();
        assertThat(((VariableReferenceNode) sum.left()).variableSymbol())
                .isSameAs(owner.classDeclarations().get(2).variableSymbol());
        assertThat(((VariableReferenceNode) sum.right()).variableSymbol())
                .isSameAs(add.parameters().getFirst().variableSymbol());
        assertThat(assignment.target().variableSymbol())
                .isSameAs(add.localDeclarations().getFirst().variableSymbol());
        BinaryExpressionNode doubled =
                (BinaryExpressionNode) returnedExpression(owner.subroutines().get(2));
        SubroutineCallNode implicitCall = (SubroutineCallNode) doubled.left();
        assertThat(implicitCall.targetSubroutine()).isSameAs(add.subroutineSymbol());
        assertThat(implicitCall.receiver()).contains(new KeywordConstantNode(KeywordConstant.THIS));
        SubroutineNode run = owner.subroutines().get(3);
        SubroutineCallNode constructorCall =
                (SubroutineCallNode) ((LetStatementNode) run.body().statements().getFirst()).assignedExpression();
        assertThat(constructorCall.receiver()).isEmpty();
        assertThat(constructorCall.targetSubroutine()).isSameAs(constructor.subroutineSymbol());
        SubroutineCallNode methodCall = (SubroutineCallNode) returnedExpression(run);
        assertThat(methodCall.targetSubroutine()).isSameAs(add.subroutineSymbol());
        assertThat(((VariableReferenceNode) methodCall.receiver().orElseThrow()).variableSymbol())
                .isSameAs(run.localDeclarations().getFirst().variableSymbol());
        assertThat(methodCall.arguments()).containsExactly(new IntegerLiteralNode(3));
    }

    @Test
    @DisplayName("Arrays, loops, branches, strings and discarded OS calls survive AST construction")
    void preservesFullStatementStructure() {
        // Arrange
        String source = """
        class Main {
          function void main() {
            var Array values;
            var int index;
            var boolean running;
            var char character;
            let values = Array.new(2);
            let running = true;
            let character = String.newLine();
            while (index < 2) {
              let values[index] = index * 3;
              let index = index + 1;
            }
            if (running) { do Output.printString("if // /* Jack */"); }
            else { do Output.printInt(values[0]); }
            let running = false;
            let values = null;
            return;
          }
        }
        """;

        // Act
        JackAstCompilationResult compilationResult = compile(source);

        // Assert
        SubroutineNode main = successfulClass(compilationResult).subroutines().getFirst();

        WhileStatementNode loop = (WhileStatementNode) main.body().statements().get(3);
        LetStatementNode arrayWrite =
                (LetStatementNode) loop.body().statements().getFirst();
        assertThat(arrayWrite.target().variableSymbol())
                .isSameAs(main.localDeclarations().getFirst().variableSymbol());
        assertThat(arrayWrite.target().arrayIndex()).containsInstanceOf(VariableReferenceNode.class);
        IfStatementNode conditional = (IfStatementNode) main.body().statements().get(4);
        DoStatementNode output =
                (DoStatementNode) conditional.thenBlock().statements().getFirst();
        assertThat(output.call().arguments()).containsExactly(new StringLiteralNode("if // /* Jack */"));
        DoStatementNode elseOutput = (DoStatementNode)
                conditional.elseBlock().orElseThrow().statements().getFirst();
        assertThat(elseOutput.call().arguments().getFirst())
                .isInstanceOfSatisfying(
                        ArrayAccessNode.class,
                        access -> assertThat(access.variableSymbol())
                                .isSameAs(arrayWrite.target().variableSymbol()));
        assertThat(((LetStatementNode) main.body().statements().get(6)).assignedExpression())
                .isEqualTo(new KeywordConstantNode(KeywordConstant.NULL));
    }

    @ParameterizedTest
    @MethodSource("binaryOperators")
    @DisplayName("Every binary operator builds its semantic operation with Jack left-to-right grouping")
    void buildsAllBinaryOperators(String spelling, Operator expected) {
        // Arrange
        String source = "class Main { function int value() { return 2 + 3 " + spelling + " 4; } }";

        // Act
        JackAstCompilationResult compilationResult = compile(source);

        // Assert
        BinaryExpressionNode expression = (BinaryExpressionNode) returnedExpression(
                successfulClass(compilationResult).subroutines().getFirst());

        assertThat(expression.operator().operator()).isEqualTo(expected);
        assertThat(expression.left())
                .isInstanceOfSatisfying(
                        BinaryExpressionNode.class,
                        left -> assertThat(left.operator().operator()).isEqualTo(Operator.ADD));
        assertThat(expression.right()).isEqualTo(new IntegerLiteralNode(4));
    }

    @Test
    @DisplayName("Parentheses and both unary operators retain nested expression structure")
    void buildsUnaryAndParenthesizedExpressions() {
        // Arrange
        String source = "class Main { function int value() { return ~(2 + -3); } }";

        // Act
        JackAstCompilationResult compilationResult = compile(source);

        // Assert
        UnaryExpressionNode expression = (UnaryExpressionNode) returnedExpression(
                successfulClass(compilationResult).subroutines().getFirst());

        assertThat(expression.operator().operator()).isEqualTo(Operator.NOT);
        BinaryExpressionNode sum = (BinaryExpressionNode) expression.operand();
        assertThat(((UnaryExpressionNode) sum.right()).operator().operator()).isEqualTo(Operator.NEGATE);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "if (condition) { return 1; } else { return 2; }",
                "if (condition) { if (condition) { return 1; } else { return 2; } } else { return 3; }",
                "if (condition) { return 1; } return 2;",
                "while (condition) { if (condition) { return 1; } } return 2;"
            })
    @DisplayName("Return guarantees compose through nested branches and following statements")
    void acceptsCompleteReturnPaths(String body) {
        // Arrange
        String source = "class Main { function int value(boolean condition) { " + body + " } }";

        // Act
        JackAstCompilationResult result = compile(source);

        // Assert
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
    }

    @ParameterizedTest
    @MethodSource("invalidPrograms")
    @DisplayName("Semantic diagnostics cover full-language declarations, calls and control flow")
    void rejectsInvalidPrograms(String declarations, DiagnosticCode expected) {
        // Arrange
        String source = "class Main { " + declarations + " }";

        // Act
        JackAstCompilationResult result = compile(source);

        // Assert
        assertThat(result)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Failure.class,
                        failure -> assertThat(failure.diagnostics())
                                .extracting(JackCompilationDiagnostic::code)
                                .contains(expected));
    }

    @Test
    @DisplayName("Errors in both branches are collected without a redundant missing-return error")
    void checksBothReturningBranches() {
        // Arrange
        String source =
                "class Main { function int value(boolean condition) { if (condition) { return first; } else { return second; } } }";

        // Act
        JackAstCompilationResult result = compile(source);

        // Assert
        assertThat(result)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Failure.class,
                        failure -> assertThat(failure.diagnostics())
                                .extracting(JackCompilationDiagnostic::code)
                                .containsExactly(DiagnosticCode.UNKNOWN_VARIABLE, DiagnosticCode.UNKNOWN_VARIABLE));
    }

    @Test
    @DisplayName("Parameters shadow class fields without replacing the class declaration")
    void resolvesNearestScope() {
        // Arrange
        String source = "class Main { field int value; method int identity(int value) { return value; } }";

        // Act
        JackAstCompilationResult compilationResult = compile(source);

        // Assert
        ClassNode owner = successfulClass(compilationResult);

        SubroutineNode method = owner.subroutines().getFirst();
        VariableSymbol reference = ((VariableReferenceNode) returnedExpression(method)).variableSymbol();
        assertThat(reference).isSameAs(method.parameters().getFirst().variableSymbol());
        assertThat(reference).isNotSameAs(owner.classDeclarations().getFirst().variableSymbol());
    }

    @Test
    @DisplayName("A supplied OS class replaces its built-in signatures and shares its own symbols")
    void usesUserSuppliedOsClass() {
        // Arrange
        List<SourceDocument> sources = List.of(
                new SourceDocument("Main.jack", "class Main { function int value() { return Math.custom(2); } }"),
                new SourceDocument("Math.jack", "class Math { function int custom(int input) { return input; } }"));

        // Act
        JackAstCompilationResult result = compiler.compile(sources, CompilationObserver.NONE);

        // Assert
        assertThat(result).isInstanceOfSatisfying(JackAstCompilationResult.Success.class, success -> {
            SubroutineCallNode call = (SubroutineCallNode) returnedExpression(
                    success.classes().getFirst().subroutines().getFirst());
            assertThat(call.targetSubroutine())
                    .isSameAs(
                            success.classes().getLast().subroutines().getFirst().subroutineSymbol());
        });
    }

    private static Stream<Arguments> binaryOperators() {
        return Stream.of(
                Arguments.of("+", Operator.ADD),
                Arguments.of("-", Operator.SUBTRACT),
                Arguments.of("*", Operator.MULTIPLY),
                Arguments.of("/", Operator.DIVIDE),
                Arguments.of("&", Operator.AND),
                Arguments.of("|", Operator.OR),
                Arguments.of("<", Operator.LESS_THAN),
                Arguments.of(">", Operator.GREATER_THAN),
                Arguments.of("=", Operator.EQUAL));
    }

    private static Stream<Arguments> invalidPrograms() {
        return Stream.of(
                Arguments.of(
                        "function int value(boolean test) { if (test) { return 1; } }", DiagnosticCode.MISSING_RETURN),
                Arguments.of("function int value() { while (true) { return 1; } }", DiagnosticCode.MISSING_RETURN),
                Arguments.of(
                        "function int value(boolean test) { if (test) { return 1; } else { return 2; } return 3; }",
                        DiagnosticCode.UNREACHABLE_STATEMENT),
                Arguments.of("field int x; static int x;", DiagnosticCode.DUPLICATE_CLASS_VARIABLE),
                Arguments.of("function void value(int x, int x) { return; }", DiagnosticCode.DUPLICATE_PARAMETER),
                Arguments.of("function void value(int x) { var int x; return; }", DiagnosticCode.DUPLICATE_LOCAL),
                Arguments.of("field Missing value;", DiagnosticCode.UNKNOWN_TYPE),
                Arguments.of("constructor int new() { return 1; }", DiagnosticCode.INVALID_CONSTRUCTOR_TYPE),
                Arguments.of(
                        "field int x; function int value() { return x; }", DiagnosticCode.INSTANCE_ACCESS_IN_FUNCTION),
                Arguments.of("function Main value() { return this; }", DiagnosticCode.INSTANCE_ACCESS_IN_FUNCTION),
                Arguments.of(
                        "function void value() { do Output.printInt(); return; }",
                        DiagnosticCode.INVALID_ARGUMENT_COUNT),
                Arguments.of("function void value() { do String.dispose(); return; }", DiagnosticCode.INVALID_RECEIVER),
                Arguments.of(
                        "function void value() { var int x; do x.dispose(); return; }",
                        DiagnosticCode.INVALID_RECEIVER),
                Arguments.of(
                        "function void value() { var Array x; let x = Array.new(1); do x.new(1); return; }",
                        DiagnosticCode.INVALID_RECEIVER),
                Arguments.of(
                        "method int value() { return 1; } function int caller() { return value(); }",
                        DiagnosticCode.INSTANCE_ACCESS_IN_FUNCTION),
                Arguments.of("function int value() { return Output.println(); }", DiagnosticCode.VOID_EXPRESSION));
    }

    private JackAstCompilationResult compile(String source) {
        return compiler.compile(List.of(new SourceDocument("Test.jack", source)), CompilationObserver.NONE);
    }

    /** Checks compilation success before exposing the class AST to structural assertions. */
    private ClassNode successfulClass(JackAstCompilationResult result) {
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return ((JackAstCompilationResult.Success) result).classes().getFirst();
    }

    private ExpressionNode returnedExpression(SubroutineNode subroutine) {
        return ((ReturnStatementNode) subroutine.body().statements().getLast())
                .returnExpression()
                .orElseThrow();
    }
}
