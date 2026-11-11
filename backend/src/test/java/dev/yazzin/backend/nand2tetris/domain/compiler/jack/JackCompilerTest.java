package dev.yazzin.backend.nand2tetris.domain.compiler.jack;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationPhase;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.support.compiler.ConcurrentCompilations;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Program declarations, local bindings and Jack function semantics")
class JackCompilerTest {
    private final JackCompiler astCompiler =
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());

    @Test
    @DisplayName("Semantic diagnostics select the original name after a supplementary character")
    void positionsSemanticErrorsAfterSupplementaryCharacter() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack", "/*\uD801\uDC00*/ class Main { function int value() { return missing; } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertDiagnostic(result, source, DiagnosticCode.UNKNOWN_VARIABLE, "missing");
        JackCompilationDiagnostic diagnostic =
                ((JackAstCompilationResult.Failure) result).diagnostics().getFirst();
        assertThat(diagnostic.column()).isEqualTo(source.sourceCode().indexOf("missing") + 1);
    }

    @Test
    @DisplayName("Syntax errors across files prevent semantic checking of the whole program")
    void stopsBeforeSemanticsWhenAnySourceHasSyntaxErrors() {
        // Arrange
        List<SourceDocument> sources = List.of(
                new SourceDocument("Main.jack", "class Main { function int value() { return missing; } }"),
                new SourceDocument("Broken.jack", "class Broken { function void run() { return } }"),
                new SourceDocument("Empty.jack", ""));

        // Act
        JackAstCompilationResult result = astCompiler.compile(sources, CompilationObserver.NONE);

        // Assert
        assertThat(result).isInstanceOfSatisfying(JackAstCompilationResult.Failure.class, failure -> {
            assertThat(failure.diagnostics())
                    .extracting(JackCompilationDiagnostic::sourceFileName)
                    .containsExactly("Broken.jack", "Empty.jack");
            assertThat(failure.diagnostics())
                    .extracting(JackCompilationDiagnostic::code)
                    .containsOnly(DiagnosticCode.SYNTAX_ERROR);
        });
    }

    @Test
    @DisplayName("Nested visits preserve distinct equal reads and bind a forward call in the same class")
    void sharesSymbolsAcrossNestedReadsAndForwardCalls() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack",
                "class Main { function int first() { var int x; return -(x + x) + Main.later(); }"
                        + " function int later() { return 1; } }");

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        JackAstCompilationResult.Success result = success(compilationResult);
        SubroutineNode first = function(result, "Main.first");
        ReturnStatementNode returned =
                (ReturnStatementNode) first.body().statements().getFirst();
        BinaryExpressionNode sum =
                (BinaryExpressionNode) returned.returnExpression().orElseThrow();
        BinaryExpressionNode reads = (BinaryExpressionNode) ((UnaryExpressionNode) sum.left()).operand();
        assertThat(reads.left()).isEqualTo(reads.right()).isNotSameAs(reads.right());
        VariableSymbol declaredVariable = first.localDeclarations().getFirst().variableSymbol();
        assertThat(((VariableReferenceNode) reads.left()).variableSymbol()).isSameAs(declaredVariable);
        assertThat(((VariableReferenceNode) reads.right()).variableSymbol()).isSameAs(declaredVariable);
        assertThat(((SubroutineCallNode) sum.right()).targetSubroutine())
                .isSameAs(function(result, "Main.later").subroutineSymbol());
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Helper.value resolves to the actual declaration in either document order")
    void resolvesCrossDocumentCall(boolean reverse) {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> sourceDocuments = reverse ? sources.reversed() : sources;

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(sourceDocuments, CompilationObserver.NONE);

        // Assert
        JackAstCompilationResult.Success result = success(compilationResult);
        SubroutineNode main = function(result, "Main.compute");
        SubroutineNode helper = function(result, "Helper.value");
        ReturnStatementNode returned =
                (ReturnStatementNode) main.body().statements().getFirst();
        SubroutineCallNode call =
                (SubroutineCallNode) returned.returnExpression().orElseThrow();
        assertThat(call.targetSubroutine()).isSameAs(helper.subroutineSymbol());
        assertThat(call.targetSubroutine().className()).isEqualTo("Helper");
        assertThat(result.classes())
                .extracting(ClassNode::name)
                .containsExactlyElementsOf(reverse ? List.of("Helper", "Main") : List.of("Main", "Helper"));
    }

    @Test
    @DisplayName("Local indices restart per function and reads and writes retain declaration identity")
    void isolatesLocalBindings() {
        // Arrange
        List<SourceDocument> sourceDocuments = List.of(new SourceDocument(
                "Main.jack",
                "class Main { function int first() { var int x, y; let y = x; return y; }"
                        + " function int second() { var int x; return x; } }"));

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(sourceDocuments, CompilationObserver.NONE);

        // Assert
        JackAstCompilationResult.Success result = success(compilationResult);
        SubroutineNode first = function(result, "Main.first");
        SubroutineNode second = function(result, "Main.second");
        assertThat(first.localDeclarations())
                .extracting(declaration -> declaration.variableSymbol().index())
                .containsExactly(0, 1);
        assertThat(second.localDeclarations())
                .extracting(declaration -> declaration.variableSymbol().index())
                .containsExactly(0);
        VariableSymbol firstX = first.localDeclarations().getFirst().variableSymbol();
        VariableSymbol firstY = first.localDeclarations().getLast().variableSymbol();
        VariableSymbol secondX = second.localDeclarations().getFirst().variableSymbol();
        LetStatementNode assignment =
                (LetStatementNode) first.body().statements().getFirst();
        assertThat(assignment.target().variableSymbol()).isSameAs(firstY);
        assertThat(((VariableReferenceNode) assignment.assignedExpression()).variableSymbol())
                .isSameAs(firstX);
        assertThat(firstX).isNotSameAs(secondX);
        ReturnStatementNode secondReturn =
                (ReturnStatementNode) second.body().statements().getFirst();
        assertThat(((VariableReferenceNode) secondReturn.returnExpression().orElseThrow()).variableSymbol())
                .isSameAs(secondX);
    }

    @Test
    @DisplayName("Equally named functions in different classes retain separate local scopes")
    void isolatesLocalScopesAcrossClasses() {
        // Arrange
        List<SourceDocument> sources = List.of(
                new SourceDocument(
                        "First.jack", "class First { function int value() { var int padding, x; return x; } }"),
                new SourceDocument("Second.jack", "class Second { function int value() { var int x; return x; } }"));

        // Act
        JackAstCompilationResult compilationResult = astCompiler.compile(sources, CompilationObserver.NONE);

        // Assert
        JackAstCompilationResult.Success result = success(compilationResult);
        SubroutineNode first = function(result, "First.value");
        SubroutineNode second = function(result, "Second.value");
        VariableSymbol firstX = first.localDeclarations().getLast().variableSymbol();
        VariableSymbol secondX = second.localDeclarations().getFirst().variableSymbol();
        assertThat(firstX.index()).isEqualTo(1);
        assertThat(secondX.index()).isZero();
        assertThat(firstX).isNotSameAs(secondX);
        ReturnStatementNode firstReturn =
                (ReturnStatementNode) first.body().statements().getFirst();
        ReturnStatementNode secondReturn =
                (ReturnStatementNode) second.body().statements().getFirst();
        assertThat(((VariableReferenceNode) firstReturn.returnExpression().orElseThrow()).variableSymbol())
                .isSameAs(firstX);
        assertThat(((VariableReferenceNode) secondReturn.returnExpression().orElseThrow()).variableSymbol())
                .isSameAs(secondX);
    }

    @Test
    @DisplayName("A local from another function is unknown at the second function's own use")
    void doesNotShareLocalNamespaces() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack",
                "class Main { function void first() { var int x; return; }" + " function int second() { return x; } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertDiagnostic(result, source, DiagnosticCode.UNKNOWN_VARIABLE, "x");
    }

    @Test
    @DisplayName("Return checks follow each function's type and continue into invalid return expressions")
    void checksReturnFormsIndependentlyPerFunction() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack",
                "class Main { function void first() { return missing; }"
                        + " function int second() { return; }"
                        + " function void third() { } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertThat(result)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Failure.class,
                        failure -> assertThat(failure.diagnostics())
                                .extracting(JackCompilationDiagnostic::code)
                                .containsExactly(
                                        DiagnosticCode.INVALID_RETURN,
                                        DiagnosticCode.UNKNOWN_VARIABLE,
                                        DiagnosticCode.INVALID_RETURN,
                                        DiagnosticCode.MISSING_RETURN));
    }

    @ParameterizedTest
    @MethodSource("invalidBodies")
    @DisplayName("Invalid literals, declarations and returns produce precise semantic diagnostics")
    void diagnosesInvalidBodies(String returnType, String body, DiagnosticCode code, String selected) {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Rules.jack", "class Main { function " + returnType + " compute() { " + body + " } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertDiagnostic(result, source, code, selected);
    }

    @Test
    @DisplayName("An out-of-range literal does not prevent diagnostics for later operands")
    void continuesAfterInvalidIntegerLiteral() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack",
                "class Main { function int compute() { return 999999999999999999999999999999 + missing + 32768; } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertThat(result).isInstanceOf(JackAstCompilationResult.Failure.class);
        List<JackCompilationDiagnostic> diagnostics = ((JackAstCompilationResult.Failure) result).diagnostics();
        assertThat(diagnostics)
                .extracting(JackCompilationDiagnostic::code)
                .containsExactly(
                        DiagnosticCode.INVALID_INTEGER_LITERAL,
                        DiagnosticCode.UNKNOWN_VARIABLE,
                        DiagnosticCode.INVALID_INTEGER_LITERAL);
        assertThat(diagnostics)
                .extracting(diagnostic -> {
                    SourceSpan range = diagnostic.range().orElseThrow();
                    return source.sourceCode().substring(range.startOffset(), range.endOffset() + 1);
                })
                .containsExactly("999999999999999999999999999999", "missing", "32768");
    }

    @Test
    @DisplayName("Duplicate classes report the later document without replacing the first declaration")
    void diagnosesDuplicateClasses() {
        // Arrange
        SourceDocument first = new SourceDocument("First.jack", "class Main { function void first() { return; } }");
        SourceDocument second = new SourceDocument("Second.jack", "class Main { function void second() { return; } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(first, second), CompilationObserver.NONE);

        // Assert
        assertDiagnostic(result, second, DiagnosticCode.DUPLICATE_CLASS, "Main");
    }

    @Test
    @DisplayName("Duplicate functions point to the repeated declaration within their class")
    void diagnosesDuplicateFunctions() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Duplicate.jack", "class Main { function void run() { return; } function int run() { return 1; } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertDiagnostic(result, source, DiagnosticCode.DUPLICATE_FUNCTION, "run");
    }

    @Test
    @DisplayName("Duplicate function bodies are checked without sharing their local declarations")
    void checksDuplicateFunctionsInSeparateScopes() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack",
                "class Main { function int value() { var int x, onlyFirst; return x; }"
                        + " function int value() { var int x; return onlyFirst; } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertThat(result)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Failure.class,
                        failure -> assertThat(failure.diagnostics())
                                .extracting(JackCompilationDiagnostic::code)
                                .containsExactly(DiagnosticCode.DUPLICATE_FUNCTION, DiagnosticCode.UNKNOWN_VARIABLE));
    }

    @ParameterizedTest
    @MethodSource("invalidCalls")
    @DisplayName("Qualified call diagnostics distinguish missing classes, functions and void values")
    void diagnosesCallTargets(String expression, String helper, DiagnosticCode code, String selected) {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Caller.jack", "class Main { function int compute() { return " + expression + "; } }");
        List<SourceDocument> sources = List.of(source, new SourceDocument("Helper.jack", helper));

        // Act
        JackAstCompilationResult result = astCompiler.compile(sources, CompilationObserver.NONE);

        // Assert
        assertDiagnostic(result, source, code, selected);
    }

    @Test
    @DisplayName("Each document retains its CRLF coordinates and errors stay in request order")
    void ordersErrorsByDocument() {
        // Arrange
        SourceDocument first = new SourceDocument(
                "First.jack", "class First {\r\n  function int value() {\r\n    return missing;\r\n  }\r\n}");
        SourceDocument second = new SourceDocument(
                "Second.jack", "class Second {\r\n  function int value() {\r\n    return 32768;\r\n  }\r\n}");

        // Act
        JackAstCompilationResult.Failure result = (JackAstCompilationResult.Failure)
                astCompiler.compile(List.of(first, second), CompilationObserver.NONE);

        // Assert
        assertThat(result.diagnostics())
                .extracting(JackCompilationDiagnostic::sourceFileName)
                .containsExactly("First.jack", "Second.jack");
        assertThat(result.diagnostics())
                .extracting(JackCompilationDiagnostic::code)
                .containsExactly(DiagnosticCode.UNKNOWN_VARIABLE, DiagnosticCode.INVALID_INTEGER_LITERAL);
        assertThat(result.diagnostics()).allSatisfy(error -> {
            assertThat(error.line()).isEqualTo(3);
            assertThat(error.column()).isEqualTo(12);
        });
        assertThat(result.diagnostics().getFirst().range()).contains(new SourceSpan(52, 58));
        assertThat(result.diagnostics().getLast().range()).contains(new SourceSpan(53, 57));
    }

    @Test
    @DisplayName("Boundary literals and reads before assignments need no definite-assignment rule")
    void acceptsLocalInitializationAndBoundaries() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack", "class Main { function int compute() { var int x; let x = x + 32767 - 0; return -x; } }");

        // Act
        JackAstCompilationResult result = astCompiler.compile(List.of(source), CompilationObserver.NONE);

        // Assert
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
    }

    @Test
    @DisplayName("Checked AST declarations are immutable and retain their shared symbols")
    void protectsCheckedDeclarations() {
        // Arrange
        SourceDocument source =
                new SourceDocument("Main.jack", "class Main { function int compute() { var int x; return x; } }");

        JackAstCompilationResult.Success result =
                success(astCompiler.compile(List.of(source), CompilationObserver.NONE));

        SubroutineNode function = function(result, "Main.compute");
        ReturnStatementNode returned =
                (ReturnStatementNode) function.body().statements().getFirst();
        VariableReferenceNode reference =
                (VariableReferenceNode) returned.returnExpression().orElseThrow();

        // Act
        Throwable localsMutationFailure =
                catchThrowable(() -> function.localDeclarations().clear());
        Throwable classesMutationFailure = catchThrowable(() -> result.classes().clear());

        // Assert
        assertThat(reference.variableSymbol())
                .isSameAs(function.localDeclarations().getFirst().variableSymbol());
        assertThat(localsMutationFailure).isInstanceOf(UnsupportedOperationException.class);
        assertThat(classesMutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Concurrent and repeated calls keep errors and binding state separate")
    void isolatesAnalysisRuns() throws Exception {
        // Arrange
        List<SourceDocument> valid = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> invalid =
                List.of(new SourceDocument("Bad.jack", "class Bad { function int value() { return missing; } }"));

        // Act
        List<JackAstCompilationResult> results = ConcurrentCompilations.run(List.of(
                () -> astCompiler.compile(valid, CompilationObserver.NONE),
                () -> astCompiler.compile(invalid, CompilationObserver.NONE),
                () -> astCompiler.compile(valid, CompilationObserver.NONE)));
        JackAstCompilationResult repeated = astCompiler.compile(valid, CompilationObserver.NONE);

        // Assert
        assertThat(results.get(0)).isInstanceOf(JackAstCompilationResult.Success.class);
        assertThat(results.get(1)).isInstanceOf(JackAstCompilationResult.Failure.class);
        JackAstCompilationResult.Success firstSuccess = success(results.get(0));
        JackAstCompilationResult.Success lastSuccess = success(results.get(2));
        assertThat(firstSuccess.classes()).containsExactlyElementsOf(lastSuccess.classes());
        SubroutineNode firstHelper = function(firstSuccess, "Helper.value");
        SubroutineNode lastHelper = function(lastSuccess, "Helper.value");
        assertThat(firstHelper.subroutineSymbol()).isNotSameAs(lastHelper.subroutineSymbol());
        ReturnStatementNode firstReturn = (ReturnStatementNode)
                function(firstSuccess, "Main.compute").body().statements().getFirst();
        ReturnStatementNode lastReturn = (ReturnStatementNode)
                function(lastSuccess, "Main.compute").body().statements().getFirst();
        assertThat(((SubroutineCallNode) firstReturn.returnExpression().orElseThrow()).targetSubroutine())
                .isSameAs(firstHelper.subroutineSymbol());
        assertThat(((SubroutineCallNode) lastReturn.returnExpression().orElseThrow()).targetSubroutine())
                .isSameAs(lastHelper.subroutineSymbol());
        assertThat(repeated).isInstanceOf(JackAstCompilationResult.Success.class);
    }

    /** This table isolates each supported semantic error without parser recovery. */
    private static Stream<Arguments> invalidBodies() {
        return Stream.of(
                Arguments.of("void", "var int x, x, y; let y = 1; return;", DiagnosticCode.DUPLICATE_LOCAL, "x"),
                Arguments.of("void", "let missing = 1; return;", DiagnosticCode.UNKNOWN_VARIABLE, "missing"),
                Arguments.of("int", "return missing;", DiagnosticCode.UNKNOWN_VARIABLE, "missing"),
                Arguments.of("int", "return 32768;", DiagnosticCode.INVALID_INTEGER_LITERAL, "32768"),
                Arguments.of("int", "return 2147483647;", DiagnosticCode.INVALID_INTEGER_LITERAL, "2147483647"),
                Arguments.of("int", "return 2147483648;", DiagnosticCode.INVALID_INTEGER_LITERAL, "2147483648"),
                Arguments.of("int", "return -32768;", DiagnosticCode.INVALID_INTEGER_LITERAL, "32768"),
                Arguments.of("int", "return;", DiagnosticCode.INVALID_RETURN, "return;"),
                Arguments.of("void", "return 1;", DiagnosticCode.INVALID_RETURN, "return 1;"),
                Arguments.of("void", "", DiagnosticCode.MISSING_RETURN, "compute"),
                Arguments.of("int", "var int x;", DiagnosticCode.MISSING_RETURN, "compute"),
                Arguments.of(
                        "void", "var int x; return; let x = 1;", DiagnosticCode.UNREACHABLE_STATEMENT, "let x = 1;"),
                Arguments.of("void", "return; return;", DiagnosticCode.UNREACHABLE_STATEMENT, "return;"));
    }

    /** Call cases identify the qualified name part or value use that caused the failure. */
    private static Stream<Arguments> invalidCalls() {
        return Stream.of(
                Arguments.of("Missing.value()", "class Helper {}", DiagnosticCode.UNKNOWN_CLASS, "Missing"),
                Arguments.of("Helper.missing()", "class Helper {}", DiagnosticCode.UNKNOWN_FUNCTION, "missing"),
                Arguments.of(
                        "Helper.value()",
                        "class Helper { function void value() { return; } }",
                        DiagnosticCode.VOID_EXPRESSION,
                        "Helper.value()"));
    }

    /**
     * Requires a complete program result with useful failure output when a diagnostic is unexpected.
     */
    private JackAstCompilationResult.Success success(JackAstCompilationResult result) {
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return (JackAstCompilationResult.Success) result;
    }

    /** Uses qualified names so assertions are independent of document order. */
    private SubroutineNode function(JackAstCompilationResult.Success result, String name) {
        return result.classes().stream()
                .flatMap(classNode -> classNode.subroutines().stream())
                .filter(value -> value.subroutineSymbol().qualifiedName().equals(name))
                .findFirst()
                .orElseThrow();
    }

    /** The final occurrence selects the later declaration in duplicate-name fixtures. */
    private void assertDiagnostic(
            JackAstCompilationResult result, SourceDocument source, DiagnosticCode code, String selected) {
        assertThat(result).isInstanceOf(JackAstCompilationResult.Failure.class);
        List<JackCompilationDiagnostic> errors = ((JackAstCompilationResult.Failure) result).diagnostics();
        int start = source.sourceCode().lastIndexOf(selected);
        assertThat(errors).singleElement().satisfies(error -> {
            assertThat(error.code()).isEqualTo(code);
            assertThat(error.phase()).isEqualTo(CompilationPhase.SEMANTIC_ANALYSIS);
            assertThat(error.sourceFileName()).isEqualTo(source.sourceFileName());
            assertThat(error.range()).contains(new SourceSpan(start, start + selected.length() - 1));
        });
    }
}
