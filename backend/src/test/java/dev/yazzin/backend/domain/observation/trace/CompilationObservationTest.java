package dev.yazzin.backend.domain.observation.trace;

import static dev.yazzin.backend.assertions.CompilationObservationsAssert.assertThatObservations;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.spy;

import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.compiler.vm.VmInstruction;
import dev.yazzin.backend.domain.model.compiler.vm.VmSegment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.fragment.JackFragmentType;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.domain.observation.compiler.VmInstructionRange;
import dev.yazzin.backend.support.compiler.CompiledTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Optional compiler observations and run-local provenance")
class CompilationObservationTest {

    @Test
    @DisplayName("Assignment literals, operator, target and implicit return retain exact VM origins")
    void collectsAssignmentProvenance() {
        //Arrange
        SourceDocument source = new SourceDocument("Main.jack", JackSourceTestFactory.assignment());

        //Act
        CompilationObservations collected = collect(List.of(source));

        //Assert
        assertThatObservations(collected).hasConsistentOccurrences().hasCompleteRenderedInstructions();
        JackSourceFragment left = jackSourceFragment(collected, JackFragmentType.INTEGER_CONSTANT, "2");
        JackSourceFragment right = jackSourceFragment(collected, JackFragmentType.INTEGER_CONSTANT, "3");
        JackSourceFragment operator = jackSourceFragment(collected, JackFragmentType.OPERATOR, "+");
        JackSourceFragment target = jackSourceFragment(collected, JackFragmentType.ASSIGNMENT_TARGET, "x");
        assertSourceToInstruction(collected, left, 1);
        assertSourceToInstruction(collected, right, 2);
        assertSourceToInstruction(collected, operator, 3);
        assertSourceToInstruction(collected, target, 4);
        JackSourceFragment returned = jackSourceFragment(collected, JackFragmentType.RETURN_STATEMENT, "return;");
        FragmentId returnAst = mappedAstId(collected, returned);
        assertThatObservations(collected)
                .hasRelation(
                        RelationType.MAPS_TO,
                        returnAst,
                        collected.vmInstructions().get(6).fragment().id());
        assertThat(collected.jackSourceFragments())
                .noneSatisfy(fragment -> assertThat(sourceText(fragment)).isEqualTo("0"));
        JackSourceFragment expression = jackSourceFragment(collected, JackFragmentType.BINARY_EXPRESSION, "2 + 3");
        VmBlock expressionBlock = collected.vmBlocks().stream()
                .filter(block -> block.instructions().equals(new VmInstructionRange("Main", 1, 4)))
                .findFirst()
                .orElseThrow();
        assertThatObservations(collected)
                .hasRelation(
                        RelationType.MAPS_TO,
                        mappedAstId(collected, expression),
                        expressionBlock.fragment().id());
        assertThat(collected.vmBlocks())
                .extracting(VmBlock::instructions)
                .contains(
                        new VmInstructionRange("Main", 1, 5),
                        new VmInstructionRange("Main", 5, 7),
                        new VmInstructionRange("Main", 0, 7));
    }

    @ParameterizedTest
    @CsvSource({
        "2 + 3 - 1, 2 + 3, 2",
        "2 + 3 - 1 * 4, 2 + 3 - 1, 3",
        "2 + (3 * 4) - 1, 2 + (3 * 4), 3",
        "(2 + 3) * 4 - 1, (2 + 3) * 4, 3"
    })
    @DisplayName("Each binary subexpression maps to its AST node and closes its own source range")
    void mapsBinarySubexpressions(String expressionText, String leftText, int binaryNodeCount) {
        //Arrange
        String sourceCode =
                JackSourceTestFactory.functionWithBody("var int x; let x = " + expressionText + "; let x = 9; return;");
        SourceDocument source = new SourceDocument("Main.jack", sourceCode);

        //Act
        CompilationObservations collected = collect(List.of(source));

        //Assert
        JackSourceFragment outer = jackSourceFragment(collected, JackFragmentType.BINARY_EXPRESSION, expressionText);
        JackSourceFragment left = jackSourceFragment(collected, JackFragmentType.BINARY_EXPRESSION, leftText);
        List<JackSourceFragment> binarySources = collected.jackSourceFragments().stream()
                .filter(fragment -> fragment.occurrence().type() == JackFragmentType.BINARY_EXPRESSION)
                .toList();
        List<AstFragment> binaryNodes = collected.astFragments().stream()
                .filter(fragment -> fragment.node() instanceof BinaryExpressionNode)
                .toList();
        assertThat(binarySources).hasSize(binaryNodeCount);
        assertThat(binaryNodes).hasSize(binaryNodeCount);
        assertThat(binarySources.stream()
                        .map(fragment -> mappedAstId(collected, fragment))
                        .toList())
                .containsExactlyInAnyOrderElementsOf(binaryNodes.stream()
                        .map(fragment -> fragment.fragment().id())
                        .toList());
        AstNode outerNode = mappedAstNode(collected, outer);
        assertThat(outerNode).isInstanceOf(BinaryExpressionNode.class);
        assertThat(((BinaryExpressionNode) outerNode).left()).isSameAs(mappedAstNode(collected, left));
        JackSourceFragment nextStatement = jackSourceFragment(collected, JackFragmentType.LET_STATEMENT, "let x = 9;");
        JackSourceFragment block = jackSourceFragment(
                collected, JackFragmentType.STATEMENT_BLOCK, "let x = " + expressionText + "; let x = 9; return;");
        assertThatObservations(collected)
                .hasRelation(
                        RelationType.CONTAINS,
                        outer.fragment().id(),
                        left.fragment().id())
                .hasRelation(
                        RelationType.CONTAINS,
                        block.fragment().id(),
                        nextStatement.fragment().id())
                .hasConsistentOccurrences()
                .hasCompleteRenderedInstructions();
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Parentheses keep enclosed source ranges exact without creating extra fragments")
    void preservesEnclosedSourceRanges(boolean crlf) throws IOException {
        //Arrange
        SourceDocument source = occurrenceSource(crlf);

        //Act
        CompilationObservations collected = collect(List.of(source));

        //Assert
        JackSourceFragment expression = jackSourceFragment(collected, JackFragmentType.BINARY_EXPRESSION, "2 + (2)");
        int groupingStart = source.sourceCode().indexOf("(2)");
        List<JackSourceFragment> literals = collected.jackSourceFragments().stream()
                .filter(fragment -> fragment.occurrence().type() == JackFragmentType.INTEGER_CONSTANT)
                .toList();
        assertThat(literals).hasSize(3);
        assertThat(literals.get(0).occurrence().span())
                .isEqualTo(new SourceSpan(
                        source.sourceCode().indexOf("2 +"), source.sourceCode().indexOf("2 +")));
        assertThat(literals.get(1).occurrence().span()).isEqualTo(new SourceSpan(groupingStart + 1, groupingStart + 1));
        assertThatObservations(collected)
                .hasRelation(
                        RelationType.CONTAINS,
                        expression.fragment().id(),
                        literals.get(1).fragment().id())
                .hasConsistentOccurrences();
        assertThat(collected.jackSourceFragments())
                .noneSatisfy(fragment -> assertThat(sourceText(fragment)).isEqualTo("(2)"));
        assertThat(collected.jackSourceFragments())
                .allSatisfy(
                        fragment -> assertThat(fragment.occurrence().document()).isSameAs(source));
    }

    @Test
    @DisplayName("Equal literal nodes and equal VM instructions retain separate occurrence mappings")
    void distinguishesEqualValues() throws IOException {
        //Arrange
        SourceDocument source = occurrenceSource(false);

        //Act
        CompilationObservations collected = collect(List.of(source));

        //Assert
        List<JackSourceFragment> literals = collected.jackSourceFragments().stream()
                .filter(fragment -> fragment.occurrence().type() == JackFragmentType.INTEGER_CONSTANT)
                .toList();
        List<AstFragment> astLiterals = collected.astFragments().stream()
                .filter(fragment -> fragment.node() instanceof IntegerLiteralNode)
                .toList();
        List<VmInstructionFragment> pushes = collected.vmInstructions().stream()
                .filter(fragment -> fragment.instruction().equals(new VmInstruction.Push(VmSegment.CONSTANT, 2)))
                .toList();
        assertThat(astLiterals).hasSize(3);
        assertThat(pushes)
                .hasSize(3)
                .extracting(VmInstructionFragment::textSpan)
                .doesNotHaveDuplicates();
        assertThat(pushes.get(0).instruction())
                .isEqualTo(pushes.get(1).instruction())
                .isNotSameAs(pushes.get(1).instruction());
        assertThat(astLiterals.get(0).node())
                .isEqualTo(astLiterals.get(1).node())
                .isNotSameAs(astLiterals.get(1).node());
        for (int literalIndex = 0; literalIndex < literals.size(); literalIndex++) {
            assertThatObservations(collected)
                    .hasRelation(
                            RelationType.MAPS_TO,
                            literals.get(literalIndex).fragment().id(),
                            astLiterals.get(literalIndex).fragment().id())
                    .hasRelation(
                            RelationType.MAPS_TO,
                            astLiterals.get(literalIndex).fragment().id(),
                            pushes.get(literalIndex).fragment().id());
        }
        assertThatObservations(collected).hasConsistentOccurrences().hasCompleteRenderedInstructions();
    }

    @Test
    @DisplayName("A block and its only statement keep distinct AST mappings despite identical spans")
    void distinguishesSyntaxAtTheSameRange() {
        //Arrange
        String sourceCode = JackSourceTestFactory.functionWithBody("return;");
        SourceDocument source = new SourceDocument("Main.jack", sourceCode);

        //Act
        CompilationObservations collected = collect(List.of(source));

        //Assert
        JackSourceFragment block = jackSourceFragment(collected, JackFragmentType.STATEMENT_BLOCK, "return;");
        JackSourceFragment returned = jackSourceFragment(collected, JackFragmentType.RETURN_STATEMENT, "return;");
        assertThat(block.occurrence().span()).isEqualTo(returned.occurrence().span());
        assertThat(block.occurrence()).isNotEqualTo(returned.occurrence());
        assertThat(block.fragment().id()).isNotEqualTo(returned.fragment().id());
        assertThat(mappedAstId(collected, block)).isNotEqualTo(mappedAstId(collected, returned));
        assertThatObservations(collected)
                .hasRelation(
                        RelationType.CONTAINS,
                        block.fragment().id(),
                        returned.fragment().id())
                .hasConsistentOccurrences()
                .hasCompleteRenderedInstructions();
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Cross-class programs keep distinct documents and modules in either input order")
    void preservesModuleAndDocumentIdentity(boolean reversed) {
        //Arrange
        List<SourceDocument> program = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> sources = reversed ? program.reversed() : program;

        //Act
        CompilationObservations collected = collect(sources);

        //Assert
        assertThatObservations(collected).hasConsistentOccurrences().hasCompleteRenderedInstructions();
        List<JackSourceFragment> classes = collected.jackSourceFragments().stream()
                .filter(fragment -> fragment.occurrence().type() == JackFragmentType.CLASS)
                .toList();
        assertThat(classes)
                .extracting(fragment -> fragment.occurrence().span().startOffset())
                .containsExactly(0, 0);
        assertThat(classes)
                .extracting(fragment -> fragment.occurrence().document())
                .containsExactlyElementsOf(sources);
        assertThat(classes.get(0).fragment().id())
                .isNotEqualTo(classes.get(1).fragment().id());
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
    @DisplayName("All official programs produce identical compiler results with and without collection")
    void preservesOfficialPrograms(String program, String fileNames) {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram(program, fileNames.split(" "));
        CompilationTraceObserver observer = new CompilationTraceObserver();

        //Act
        CompiledTestProgram standalone = CompilerTestFactory.compileVm(sources);
        CompiledTestProgram observed = CompilerTestFactory.compileVm(sources, observer);

        //Assert
        assertThat(observed).isEqualTo(standalone);
        assertThatObservations(observer.collectedObservations())
                .hasConsistentOccurrences()
                .hasCompleteRenderedInstructions();
    }

    @Test
    @DisplayName("All focused VM fixtures keep the same translation and complete instruction provenance")
    void preservesFocusedVmPrograms() {
        //Arrange
        List<SourceDocument> sources = List.of(
                        "Arrays",
                        "Counter",
                        "Flow",
                        "Marker",
                        "Operators",
                        "Text",
                        "StaticMain",
                        "StaticHelper",
                        "LabelMain",
                        "LabelHelper")
                .stream()
                .map(name -> JackSourceTestFactory.vmProgram(name + ".jack"))
                .toList();
        CompilationTraceObserver observer = new CompilationTraceObserver();

        //Act
        CompiledTestProgram standalone = CompilerTestFactory.compileVm(sources);
        CompiledTestProgram observed = CompilerTestFactory.compileVm(sources, observer);

        //Assert
        assertThat(observed).isEqualTo(standalone);
        assertThatObservations(observer.collectedObservations())
                .hasConsistentOccurrences()
                .hasCompleteRenderedInstructions();
    }

    @ParameterizedTest
    @ValueSource(strings = {"class Main {", "class Main { function int compute() { return missing; } }"})
    @DisplayName("Syntax and semantic failures preserve the unobserved compiler diagnostics")
    void preservesFailures(String sourceCode) {
        //Arrange
        List<SourceDocument> sources = List.of(new SourceDocument("Main.jack", sourceCode));
        CompilationTraceObserver observer = new CompilationTraceObserver();

        //Act
        JackAstCompilationResult standalone =
                CompilerTestFactory.jackCompiler().compile(sources, CompilationObserver.NONE);
        JackAstCompilationResult observed = CompilerTestFactory.jackCompiler().compile(sources, observer);

        //Assert
        assertThat(observed).isEqualTo(standalone).isInstanceOf(JackAstCompilationResult.Failure.class);
    }

    @Test
    @DisplayName("A controlled observer failure propagates to the caller")
    void propagatesObserverFailure() {
        //Arrange
        CompilationTraceObserver observer = spy(new CompilationTraceObserver());
        IllegalStateException failure = new IllegalStateException("Controlled collection failure");
        doThrow(failure).when(observer).vmModuleRendered(any());
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();

        //Act
        Throwable thrown = catchThrowable(() -> CompilerTestFactory.compileVm(sources, observer));

        //Assert
        assertThat(thrown).isSameAs(failure);
    }

    @Test
    @DisplayName("Empty classes retain source and AST observations without invented VM instructions")
    void retainsEmptyModules() {
        //Arrange
        SourceDocument source = new SourceDocument("Empty.jack", "class Empty {}");

        //Act
        CompilationObservations collected = collect(List.of(source));

        //Assert
        assertThat(collected.jackSourceFragments()).hasSize(1);
        assertThat(collected.astFragments()).hasSize(1);
        assertThat(collected.vmInstructions()).isEmpty();
        assertThat(collected.vmBlocks()).isEmpty();
        assertThat(collected.renderedModules())
                .singleElement()
                .satisfies(module -> assertThat(module.text()).isEmpty());
        assertThatObservations(collected).hasCompleteRenderedInstructions();
    }

    @Test
    @DisplayName("Repeated and concurrent observed compilations retain deterministic independent results")
    void isolatesObserverData() {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        CompilationObservations expected = collect(sources);

        //Act
        List<CompletableFuture<CompilationObservations>> runs = IntStream.range(0, 8)
                .mapToObj(index -> CompletableFuture.supplyAsync(() -> collect(sources)))
                .toList();
        List<CompilationObservations> results =
                runs.stream().map(CompletableFuture::join).toList();

        //Assert
        assertThat(results).allSatisfy(collected -> {
            assertThat(collected).isEqualTo(expected).isNotSameAs(expected);
            assertThat(collected.astFragments().getFirst().node())
                    .isNotSameAs(expected.astFragments().getFirst().node());
        });
        assertThatThrownBy(() -> expected.jackSourceFragments().clear())
                .isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Reading a completed collection twice preserves the same fragments and relations")
    void keepsSnapshotsIndependent() {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        CompilationTraceObserver observer = new CompilationTraceObserver();
        CompiledTestProgram result = CompilerTestFactory.compileVm(sources, observer);

        //Act
        CompilationObservations first = observer.collectedObservations();
        CompilationObservations second = observer.collectedObservations();

        //Assert
        assertThat(second).isEqualTo(first);
        assertThatObservations(second).hasConsistentOccurrences();
    }

    /** Keeps each test's Act call on the real compiler with a fresh observer. */
    private CompilationObservations collect(List<SourceDocument> sources) {
        CompilationTraceObserver observer = new CompilationTraceObserver();
        CompiledTestProgram result = CompilerTestFactory.compileVm(sources, observer);
        return observer.collectedObservations();
    }

    /** Selects source syntax by its original spelling rather than by generated fragment IDs. */
    private JackSourceFragment jackSourceFragment(
            CompilationObservations collected, JackFragmentType type, String text) {
        return collected.jackSourceFragments().stream()
                .filter(fragment -> fragment.occurrence().type() == type
                        && sourceText(fragment).equals(text))
                .findFirst()
                .orElseThrow();
    }

    /** Reads inclusive spans directly from the immutable original document. */
    private String sourceText(JackSourceFragment fragment) {
        SourceSpan span = fragment.occurrence().span();
        return fragment.occurrence().document().sourceCode().substring(span.startOffset(), span.endOffset() + 1);
    }

    /** Follows the directly recorded source association without inferring it from value equality. */
    private AstNode mappedAstNode(CompilationObservations collected, JackSourceFragment source) {
        FragmentId astId = mappedAstId(collected, source);
        return collected.astFragments().stream()
                .filter(fragment -> fragment.fragment().id().equals(astId))
                .findFirst()
                .orElseThrow()
                .node();
    }

    /** Finds the AST fragment directly associated with the supplied JACK fragment. */
    private FragmentId mappedAstId(CompilationObservations collected, JackSourceFragment source) {
        return collected.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO
                        && relation.sources().contains(source.fragment().id()))
                .findFirst()
                .orElseThrow()
                .targets()
                .iterator()
                .next();
    }

    /** Checks both actual transformation steps against an independently chosen VM position. */
    private void assertSourceToInstruction(
            CompilationObservations collected, JackSourceFragment source, int instructionIndex) {
        FragmentId astId = mappedAstId(collected, source);
        assertThatObservations(collected)
                .hasRelation(
                        RelationType.MAPS_TO,
                        astId,
                        collected
                                .vmInstructions()
                                .get(instructionIndex)
                                .fragment()
                                .id());
    }

    /** Reuses one source fixture while checking both LF and untouched CRLF coordinate contracts. */
    private SourceDocument occurrenceSource(boolean crlf) throws IOException {
        try (InputStream input = getClass().getResourceAsStream("/jack-programs/observation/Occurrences.jack")) {
            String source = new String(input.readAllBytes(), StandardCharsets.UTF_8).replace("\r\n", "\n");
            return new SourceDocument("Occurrences.jack", crlf ? source.replace("\n", "\r\n") : source);
        }
    }
}
