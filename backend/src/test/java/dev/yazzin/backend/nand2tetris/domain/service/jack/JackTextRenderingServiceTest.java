package dev.yazzin.backend.nand2tetris.domain.service.jack;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.jack.AstNodeTextSpan;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.KeywordConstant;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.ConcurrentCompilations;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("AST to JACK text rendering")
class JackTextRenderingServiceTest {
    private final JackCompiler jackCompiler =
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());
    private final JackTextRenderingService renderer = new JackTextRenderingService();
    private final VmCompiler vmCompiler = new VmCompiler();

    @Test
    @DisplayName("Rendering an AST state preserves class order and node identity in separate documents")
    void rendersClassesOfOneState() {
        // Arrange
        ClassNode mainClass = new ClassNode("Main", List.of(), List.of());
        ClassNode helperClass = new ClassNode("Helper", List.of(), List.of());

        // Act
        List<RenderedJackClass> renderedClasses = renderer.renderClasses(List.of(mainClass, helperClass));

        // Assert
        assertThat(renderedClasses)
                .extracting(RenderedJackClass::text)
                .containsExactly("class Main {\n}", "class Helper {\n}");
        assertThat(renderedClasses.getFirst().renderedClassNode()).isSameAs(mainClass);
        assertThat(renderedClasses.getLast().renderedClassNode()).isSameAs(helperClass);
    }

    @Test
    @DisplayName("A simple class in renderer formatting produces exactly its input text")
    void preservesSimpleClassTextExactly() {
        // Arrange
        SourceDocument source =
                new SourceDocument("Simple.jack", readLfText("/jack-programs/rendering-roundtrip/Simple.jack"));
        ClassNode checkedClassNode = checkedClasses(List.of(source)).getFirst();

        // Act
        RenderedJackClass rendered = renderer.render(checkedClassNode);

        // Assert
        assertThat(rendered.text()).isEqualTo(source.sourceCode());
    }

    @Test
    @DisplayName("Generated JACK has stable formatting and separate ranges for equal literal occurrences")
    void rendersTextAndOccurrenceRanges() {
        // Arrange
        SourceDocument source =
                new SourceDocument("Occurrences.jack", readLfText("/jack-programs/observation/Occurrences.jack"));
        ClassNode checkedClassNode = checkedClasses(List.of(source)).getFirst();
        LetStatementNode assignment = (LetStatementNode)
                checkedClassNode.subroutines().getFirst().body().statements().getFirst();
        BinaryExpressionNode expression = (BinaryExpressionNode) assignment.assignedExpression();
        String expected = readLfText("/jack-programs/observation/Occurrences.expected.jack")
                .stripTrailing();

        // Act
        RenderedJackClass rendered = renderer.render(checkedClassNode);

        // Assert
        assertThat(rendered.renderedClassNode()).isSameAs(checkedClassNode);
        assertThat(rendered.text()).isEqualTo(expected);
        assertNodeText(rendered, checkedClassNode, expected);
        assertNodeText(rendered, assignment, "let value = (2 + 2);");
        assertNodeText(rendered, expression, "(2 + 2)");
        assertNodeText(rendered, expression.operator(), "+");
        assertNodeText(rendered, expression.left(), "2");
        assertNodeText(rendered, expression.right(), "2");
        assertThat(expression.left()).isEqualTo(expression.right()).isNotSameAs(expression.right());
        assertThat(nodeSpan(rendered, expression.left()).span().startOffset())
                .isLessThan(nodeSpan(rendered, expression.right()).span().startOffset());
        assertThat(rendered.nodeSpans()).allSatisfy(mapping -> {
            assertThat(mapping.span().startOffset()).isNotNegative();
            assertThat(mapping.span().endOffset()).isLessThan(rendered.text().length());
        });
    }

    @Test
    @DisplayName("Empty blocks have no text ranges and render as valid empty branches")
    void preservesEmptyBlocks() {
        // Arrange
        SourceDocument source =
                new SourceDocument("Occurrences.jack", readLfText("/jack-programs/observation/Occurrences.jack"));
        ClassNode checkedClassNode = checkedClasses(List.of(source)).getFirst();
        IfStatementNode conditional = (IfStatementNode)
                checkedClassNode.subroutines().getLast().body().statements().getFirst();

        // Act
        RenderedJackClass rendered = renderer.render(checkedClassNode);
        JackAstCompilationResult recompilation = jackCompiler.compile(
                List.of(new SourceDocument(source.sourceFileName(), rendered.text())), CompilationObserver.NONE);

        // Assert
        assertThat(rendered.nodeSpans()).noneMatch(mapping -> mapping.node() == conditional.thenBlock());
        assertNodeText(rendered, conditional, "if (true) {\n        }");
        assertThat(recompilation)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Success.class,
                        checkedAst -> assertThat(checkedAst.classes()).containsExactly(checkedClassNode));
    }

    @Test
    @DisplayName("Object receivers have ranges while implicit this receivers remain unqualified")
    void preservesCallReceivers() {
        // Arrange
        ClassNode checkedClassNode = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Counter.jack")))
                .getFirst();

        // Act
        RenderedJackClass rendered = renderer.render(checkedClassNode);
        JackAstCompilationResult recompilation = jackCompiler.compile(
                List.of(new SourceDocument("Counter.jack", rendered.text())), CompilationObserver.NONE);

        // Assert
        assertThat(rendered.text()).contains("return (add(amount) + add(amount));", "do first.add(1);");
        List<SubroutineCallNode> calls = rendered.nodeSpans().stream()
                .map(AstNodeTextSpan::node)
                .filter(SubroutineCallNode.class::isInstance)
                .map(SubroutineCallNode.class::cast)
                .toList();
        for (SubroutineCallNode call : calls) {
            assertReceiverRange(rendered, call);
        }
        assertThat(recompilation)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Success.class,
                        checkedAst -> assertThat(checkedAst.classes()).containsExactly(checkedClassNode));
    }

    @Test
    @DisplayName("Declarations and parameters retain separate ranges and their original symbols")
    void mapsDeclarations() {
        // Arrange
        ClassNode checkedClassNode = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Counter.jack")))
                .getFirst();
        SubroutineNode constructor = checkedClassNode.subroutines().getFirst();
        SubroutineNode method = checkedClassNode.subroutines().get(1);

        // Act
        RenderedJackClass rendered = renderer.render(checkedClassNode);

        // Assert
        assertNodeText(rendered, checkedClassNode.classDeclarations().get(0), "static int count;");
        assertNodeText(rendered, checkedClassNode.classDeclarations().get(1), "field int value;");
        assertNodeText(rendered, checkedClassNode.classDeclarations().get(2), "field int padding;");
        assertNodeText(rendered, constructor.parameters().getFirst(), "int initial");
        assertNodeText(rendered, method.parameters().getFirst(), "int amount");
        assertNodeText(rendered, method.localDeclarations().getFirst(), "var int result;");
        VariableDeclarationNode parameter = (VariableDeclarationNode)
                nodeSpan(rendered, method.parameters().getFirst()).node();
        assertThat(parameter.variableSymbol())
                .isSameAs(method.parameters().getFirst().variableSymbol());
    }

    @Test
    @DisplayName("Array targets, nested indexes and read expressions keep their own exact ranges")
    void mapsArrayExpressions() {
        // Arrange
        ClassNode checkedClassNode = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Arrays.jack")))
                .getFirst();
        LetStatementNode assignment = (LetStatementNode)
                checkedClassNode.subroutines().getFirst().body().statements().get(5);
        BinaryExpressionNode index =
                (BinaryExpressionNode) assignment.target().arrayIndex().orElseThrow();
        BinaryExpressionNode value = (BinaryExpressionNode) assignment.assignedExpression();

        // Act
        RenderedJackClass rendered = renderer.render(checkedClassNode);

        // Assert
        assertNodeText(rendered, assignment, "let left[(right[1] - 3)] = (left[1] * 2);");
        assertNodeText(rendered, assignment.target(), "left[(right[1] - 3)]");
        assertNodeText(rendered, index, "(right[1] - 3)");
        assertNodeText(rendered, index.left(), "right[1]");
        assertNodeText(rendered, value.left(), "left[1]");
        assertNodeText(rendered, value.operator(), "*");
    }

    @ParameterizedTest
    @CsvSource({
        "Seven, Main.jack",
        "ConvertToBin, Main.jack",
        "Average, Main.jack",
        "ComplexArrays, Main.jack",
        "Square, Main.jack Square.jack SquareGame.jack",
        "Pong, Main.jack Ball.jack Bat.jack PongGame.jack"
    })
    @DisplayName("Official programs retain their AST and exact VM instructions after JACK regeneration")
    void roundTripsOfficialPrograms(String program, String sourceFileNames) {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, sourceFileNames.split(" "));
        List<ClassNode> originalClasses = checkedClasses(sources);
        List<VmModule> expectedModules = vmCompiler.compile(originalClasses, CompilationObserver.NONE);

        // Act
        JackAstCompilationResult recompilation = renderAndReparse(originalClasses);
        List<VmModule> actualModules = recompilation instanceof JackAstCompilationResult.Success checkedAst
                ? vmCompiler.compile(checkedAst.classes(), CompilationObserver.NONE)
                : List.of();

        // Assert
        assertThat(recompilation)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Success.class,
                        checkedAst -> assertThat(checkedAst.classes()).containsExactlyElementsOf(originalClasses));
        assertThat(actualModules).containsExactlyElementsOf(expectedModules);
    }

    @ParameterizedTest
    @ValueSource(strings = {"Counter", "Flow", "Operators", "Arrays", "Text", "Marker"})
    @DisplayName("Focused language programs preserve grouping, declarations, calls and VM instructions")
    void roundTripsFocusedPrograms(String className) {
        // Arrange
        List<ClassNode> originalClasses = checkedClasses(List.of(JackSourceTestFactory.vmProgram(className + ".jack")));
        List<VmModule> expectedModules = vmCompiler.compile(originalClasses, CompilationObserver.NONE);

        // Act
        JackAstCompilationResult recompilation = renderAndReparse(originalClasses);
        List<VmModule> actualModules = recompilation instanceof JackAstCompilationResult.Success checkedAst
                ? vmCompiler.compile(checkedAst.classes(), CompilationObserver.NONE)
                : List.of();

        // Assert
        assertThat(recompilation)
                .isInstanceOfSatisfying(
                        JackAstCompilationResult.Success.class,
                        checkedAst -> assertThat(checkedAst.classes()).containsExactlyElementsOf(originalClasses));
        assertThat(actualModules).containsExactlyElementsOf(expectedModules);
    }

    @Test
    @DisplayName("Repeated and concurrent render calls keep their text and ranges independent")
    void isolatesRenderCalls() throws Exception {
        // Arrange
        ClassNode counter = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Counter.jack")))
                .getFirst();
        ClassNode flow = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Flow.jack")))
                .getFirst();
        RenderedJackClass expectedCounter = renderer.render(counter);
        RenderedJackClass expectedFlow = renderer.render(flow);

        // Act
        List<RenderedJackClass> results =
                ConcurrentCompilations.run(List.of(() -> renderer.render(counter), () -> renderer.render(flow)));
        RenderedJackClass repeated = renderer.render(counter);

        // Assert
        assertThat(results.get(0)).isEqualTo(expectedCounter);
        assertThat(results.get(1)).isEqualTo(expectedFlow);
        assertThat(repeated).isEqualTo(expectedCounter);
    }

    @Test
    @DisplayName("Rendered results isolate their range lists from caller mutation")
    void freezesNodeRanges() {
        // Arrange
        ClassNode checkedClassNode = checkedClasses(List.of(JackSourceTestFactory.vmProgram("Marker.jack")))
                .getFirst();
        RenderedJackClass original = renderer.render(checkedClassNode);
        List<AstNodeTextSpan> mutableSpans = new ArrayList<>(original.nodeSpans());

        // Act
        RenderedJackClass copied = new RenderedJackClass(checkedClassNode, original.text(), mutableSpans);
        mutableSpans.clear();

        Throwable spansMutationFailure = catchThrowable(() -> copied.nodeSpans().clear());

        // Assert
        assertThat(copied.nodeSpans()).containsExactlyElementsOf(original.nodeSpans());
        assertThat(spansMutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    /** Compiles the test source into checked ASTs whose variable and function references are resolved. */
    private List<ClassNode> checkedClasses(List<SourceDocument> sources) {
        JackAstCompilationResult result = jackCompiler.compile(sources, CompilationObserver.NONE);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        return ((JackAstCompilationResult.Success) result).classes();
    }

    /** Renders and recompiles all classes together so calls between classes can still be checked. */
    private JackAstCompilationResult renderAndReparse(List<ClassNode> classes) {
        List<SourceDocument> sources = classes.stream()
                .map(renderer::render)
                .map(rendered -> new SourceDocument(rendered.renderedClassNode().name() + ".jack", rendered.text()))
                .toList();
        return jackCompiler.compile(sources, CompilationObserver.NONE);
    }

    /** Checks the generated text covered by the node's range, including the final character. */
    private void assertNodeText(RenderedJackClass rendered, AstNode node, String expected) {
        AstNodeTextSpan mapping = nodeSpan(rendered, node);
        String actual = rendered.text()
                .substring(mapping.span().startOffset(), mapping.span().endOffset() + 1);
        assertThat(actual).isEqualTo(expected);
    }

    /** Finds the range for this exact AST node object so nodes with equal values remain separate. */
    private AstNodeTextSpan nodeSpan(RenderedJackClass rendered, AstNode node) {
        List<AstNodeTextSpan> matches = rendered.nodeSpans().stream()
                .filter(mapping -> mapping.node() == node)
                .toList();
        assertThat(matches).hasSize(1);
        return matches.getFirst();
    }

    /** Checks the object name's text range for an object call. Calls on the current object have no receiver text. */
    private void assertReceiverRange(RenderedJackClass rendered, SubroutineCallNode call) {
        if (call.receiver().isEmpty()) {
            return;
        }
        ExpressionNode receiver = call.receiver().orElseThrow();
        if (receiver instanceof KeywordConstantNode keyword && keyword.constant() == KeywordConstant.THIS) {
            assertThat(rendered.nodeSpans()).noneMatch(mapping -> mapping.node() == receiver);
            return;
        }
        VariableReferenceNode variable = (VariableReferenceNode) receiver;
        assertNodeText(rendered, receiver, variable.variableSymbol().variableName());
    }
}
