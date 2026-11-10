package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.visitors;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticResult;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackProgramSymbolTable;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.ParsedJackSource;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.JackType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineSymbol;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Own AST construction through the real ANTLR visitor")
class JackAstBuilderVisitorTest {
    private final JackCompiler astCompiler =
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());

    @Test
    @DisplayName("AST construction reuses the exact declaration symbols retained in the function scope")
    void reusesSymbolsFromFunctionScope() {
        // Arrange
        SourceDocument source = new SourceDocument("Main.jack", JackSourceTestFactory.assignment());
        ParsedJackSource parsedSource = new JackSourceParser().parse(source);
        JackSemanticResult semantics = new JackSemanticAnalyzer().analyze(List.of(parsedSource));
        JackProgramSymbolTable symbolTable = semantics.symbolTable();
        SubroutineSymbol declaredSubroutineSymbol = symbolTable.resolveSubroutine("Main.main");
        VariableSymbol declaredVariableSymbol =
                symbolTable.subroutineScope("Main.main").resolveVariable("x");

        // Act
        List<ClassNode> classes =
                new JackAstBuilder().build(List.of(parsedSource), symbolTable, CompilationObserver.NONE);

        // Assert
        assertThat(semantics.diagnostics()).isEmpty();
        ClassNode ast = classes.getFirst();
        SubroutineNode function = ast.subroutines().getFirst();
        LetStatementNode assignment =
                (LetStatementNode) function.body().statements().getFirst();
        assertThat(function.subroutineSymbol()).isSameAs(declaredSubroutineSymbol);
        assertThat(function.localDeclarations().getFirst().variableSymbol()).isSameAs(declaredVariableSymbol);
        assertThat(assignment.target().variableSymbol()).isSameAs(declaredVariableSymbol);
        assertThat(declaredVariableSymbol.index()).isZero();
    }

    @Test
    @DisplayName("The assignment reference has typed compiler children without source metadata")
    void buildsReferenceAssignment() {
        // Arrange
        String text = JackSourceTestFactory.assignment();
        SourceDocument source = new SourceDocument("Main.jack", text);

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        ClassNode ast = successfulAst(compilationResult);

        assertThat(ast.name()).isEqualTo("Main");
        assertThat(ast.subroutines()).hasSize(1);
        SubroutineNode function = ast.subroutines().getFirst();
        assertThat(function.subroutineSymbol().subroutineName()).isEqualTo("main");
        assertThat(function.subroutineSymbol().returnType()).isEqualTo(JackType.VOID);
        assertThat(function.localDeclarations())
                .extracting(declaration -> declaration.variableSymbol().variableName())
                .containsExactly("x");
        assertThat(function.body().statements()).hasSize(2);
        LetStatementNode assignment =
                (LetStatementNode) function.body().statements().getFirst();
        BinaryExpressionNode addition = (BinaryExpressionNode) assignment.assignedExpression();
        assertThat(assignment.target().variableSymbol().variableName()).isEqualTo("x");
        assertThat(addition.left()).isEqualTo(new IntegerLiteralNode(2));
        assertThat(addition.operator()).isEqualTo(new OperatorNode(Operator.ADD));
        assertThat(addition.right()).isEqualTo(new IntegerLiteralNode(3));
        ReturnStatementNode returned =
                (ReturnStatementNode) function.body().statements().getLast();
        assertThat(returned.returnExpression()).isEmpty();
    }

    @Test
    @DisplayName("JACK parsing groups subtraction left to right and respects parentheses")
    void preservesJackGrouping() {
        // Arrange
        SourceDocument leftSource = expressionSource("8 - 3 - 1");
        SourceDocument groupedSource = expressionSource("8 - (3 - 1)");

        // Act
        JackAstCompilationResult leftCompilationResult =
                astCompiler.compile(List.of(leftSource), CompilationObserver.NONE);
        JackAstCompilationResult groupedCompilationResult =
                astCompiler.compile(List.of(groupedSource), CompilationObserver.NONE);

        // Assert
        BinaryExpressionNode left = (BinaryExpressionNode) returnedExpression(successfulAst(leftCompilationResult));
        BinaryExpressionNode grouped =
                (BinaryExpressionNode) returnedExpression(successfulAst(groupedCompilationResult));

        assertThat(left.left()).isInstanceOf(BinaryExpressionNode.class);
        assertThat(left.right()).isInstanceOf(IntegerLiteralNode.class);
        assertThat(grouped.left()).isInstanceOf(IntegerLiteralNode.class);
        assertThat(grouped.right()).isInstanceOf(BinaryExpressionNode.class);
    }

    @Test
    @DisplayName("Unary minus and repeated literals retain distinct occurrences after CRLF comments")
    void preservesUnaryAndRepeatedSourceOccurrences() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Repeated.jack", "/* first */\r\nclass Main {\r\n function int compute() { return -(2 + 2); }\r\n}");

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        ClassNode ast = successfulAst(compilationResult);
        UnaryExpressionNode unary = (UnaryExpressionNode) returnedExpression(ast);
        BinaryExpressionNode addition = (BinaryExpressionNode) unary.operand();

        assertThat(unary.operator().operator()).isEqualTo(Operator.NEGATE);
        assertThat(addition.left()).isNotSameAs(addition.right());
    }

    @Test
    @DisplayName("Comma declarations produce one name node per occurrence in declaration order")
    void separatesLocalDeclarations() {
        // Arrange
        SourceDocument source = new SourceDocument("Main.jack", JackSourceTestFactory.supportedExpressions());

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        ClassNode ast = successfulAst(compilationResult);

        assertThat(ast.subroutines())
                .extracting(subroutine -> subroutine.subroutineSymbol().subroutineName())
                .containsExactly("compute", "main");
        List<VariableDeclarationNode> localDeclarations =
                ast.subroutines().getFirst().localDeclarations();
        assertThat(localDeclarations)
                .extracting(declaration -> declaration.variableSymbol().variableName())
                .containsExactly("x", "y");
        assertThat(ast.subroutines().getLast().localDeclarations()).isEmpty();
    }

    @Test
    @DisplayName("Qualified calls retain their class and function names")
    void buildsQualifiedCall() {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(sources, CompilationObserver.NONE);

        // Assert
        SubroutineCallNode call = (SubroutineCallNode) returnedExpression(successfulAst(compilationResult));

        assertThat(call.targetSubroutine().className()).isEqualTo("Helper");
        assertThat(call.targetSubroutine().subroutineName()).isEqualTo("value");
    }

    @Test
    @DisplayName("The largest valid Jack integer becomes an int literal after semantic checking")
    void buildsBoundaryInteger() {
        // Arrange
        SourceDocument source = expressionSource("32767");

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        IntegerLiteralNode literal = (IntegerLiteralNode) returnedExpression(successfulAst(compilationResult));

        assertThat(literal.literalValue()).isEqualTo(32767);
    }

    /** This fixture varies the expression while keeping a valid integer-returning function. */
    private SourceDocument expressionSource(String expression) {
        return new SourceDocument("Main.jack", "class Main { function int compute() { return " + expression + "; } }");
    }

    /** Checks compilation success and returns the first class AST for structural assertions. */
    private ClassNode successfulAst(JackAstCompilationResult result) {
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return ((JackAstCompilationResult.Success) result).classes().getFirst();
    }

    /** These fixtures have exactly one return whose value is the expression being tested. */
    private ExpressionNode returnedExpression(ClassNode ast) {
        ReturnStatementNode returned = (ReturnStatementNode)
                ast.subroutines().getFirst().body().statements().getFirst();
        return returned.returnExpression().orElseThrow();
    }
}
