package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.IfStatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.LetStatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.StatementBlockNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.StatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.SubroutineNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.WhileStatementNode;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Building subroutine control flow graphs")
class ControlFlowGraphBuilderTest {
    @Test
    @DisplayName("Nested branches and loops connect both paths and the loop back edge")
    void connectsNestedBranchesAndLoops() {
        // Arrange
        SubroutineNode subroutine = checkedSubroutine("""
                let x = 1;
                while (x) {
                    if (x) { let x = 2; } else { let x = 3; }
                }
                return;
                """);
        List<StatementNode> statements = subroutine.body().statements();
        WhileStatementNode loop = (WhileStatementNode) statements.get(1);
        IfStatementNode conditional = (IfStatementNode) loop.body().statements().getFirst();
        StatementNode thenStatement = conditional.thenBlock().statements().getFirst();
        StatementNode elseStatement =
                conditional.elseBlock().orElseThrow().statements().getFirst();

        // Act
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);
        ControlFlowPoint assignment = pointFor(graph, statements.getFirst());
        ControlFlowPoint loopCondition = pointFor(graph, loop);
        ControlFlowPoint ifCondition = pointFor(graph, conditional);
        ControlFlowPoint thenPoint = pointFor(graph, thenStatement);
        ControlFlowPoint elsePoint = pointFor(graph, elseStatement);
        ControlFlowPoint returnPoint = pointFor(graph, statements.getLast());

        // Assert
        assertThat(graph.subroutine()).isSameAs(subroutine);
        assertThat(graph.successors(graph.entry())).containsExactly(assignment);
        assertThat(graph.successors(assignment)).containsExactly(loopCondition);
        assertThat(loopCondition.kind()).isEqualTo(ControlFlowPointKind.CONDITION);
        assertThat(graph.successors(loopCondition)).containsExactlyInAnyOrder(ifCondition, returnPoint);
        assertThat(graph.successors(ifCondition)).containsExactlyInAnyOrder(thenPoint, elsePoint);
        assertThat(graph.successors(thenPoint)).containsExactly(loopCondition);
        assertThat(graph.successors(elsePoint)).containsExactly(loopCondition);
        assertThat(graph.predecessors(loopCondition)).containsExactlyInAnyOrder(assignment, thenPoint, elsePoint);
        assertThat(graph.successors(returnPoint)).containsExactly(graph.exit());
        assertThat(((LetStatementNode) assignment.statement().orElseThrow())
                        .target()
                        .variableSymbol())
                .isSameAs(subroutine.localDeclarations().getFirst().variableSymbol());
    }

    @Test
    @DisplayName("Empty branches share their continuation and empty loops return to their condition")
    void connectsEmptyBlocks() {
        // Arrange
        SubroutineNode subroutine = checkedSubroutine("if (x) {} else {} while (x) {} return;");
        List<StatementNode> statements = subroutine.body().statements();

        // Act
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);
        ControlFlowPoint conditional = pointFor(graph, statements.get(0));
        ControlFlowPoint loop = pointFor(graph, statements.get(1));
        ControlFlowPoint returned = pointFor(graph, statements.get(2));

        // Assert
        assertThat(graph.successors(conditional)).containsExactly(loop);
        assertThat(graph.successors(loop)).containsExactlyInAnyOrder(loop, returned);
        assertThat(graph.predecessors(loop)).containsExactlyInAnyOrder(conditional, loop);
        assertThat(graph.successors(returned)).containsExactly(graph.exit());
    }

    @Test
    @DisplayName("Return goes to exit without making later statements reachable")
    void returnDoesNotFallThrough() {
        // Arrange
        SubroutineNode checked = checkedSubroutine("let x = 1; return;");
        StatementNode assignment = checked.body().statements().getFirst();
        StatementNode returned = checked.body().statements().getLast();
        SubroutineNode subroutine = new SubroutineNode(
                checked.subroutineSymbol(),
                checked.parameters(),
                checked.localDeclarations(),
                new StatementBlockNode(List.of(returned, assignment)));

        // Act
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);
        ControlFlowPoint returnPoint = pointFor(graph, returned);
        ControlFlowPoint unreachable = pointFor(graph, assignment);

        // Assert
        assertThat(graph.successors(graph.entry())).containsExactly(returnPoint);
        assertThat(graph.successors(returnPoint)).containsExactly(graph.exit());
        assertThat(graph.predecessors(unreachable)).isEmpty();
        assertThat(graph.successors(unreachable)).containsExactly(graph.exit());
    }

    @Test
    @DisplayName("A return inside a branch exits while the other path continues")
    void branchReturnAndMissingElse() {
        // Arrange
        SubroutineNode subroutine = checkedSubroutine("if (x) { return; } let x = 1; return;");
        List<StatementNode> statements = subroutine.body().statements();
        IfStatementNode conditional = (IfStatementNode) statements.getFirst();
        StatementNode branchReturn = conditional.thenBlock().statements().getFirst();

        // Act
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);
        ControlFlowPoint condition = pointFor(graph, conditional);
        ControlFlowPoint branchReturnPoint = pointFor(graph, branchReturn);
        ControlFlowPoint assignment = pointFor(graph, statements.get(1));
        ControlFlowPoint finalReturn = pointFor(graph, statements.get(2));

        // Assert
        assertThat(graph.successors(condition)).containsExactlyInAnyOrder(branchReturnPoint, assignment);
        assertThat(graph.successors(branchReturnPoint)).containsExactly(graph.exit());
        assertThat(graph.predecessors(assignment)).containsExactly(condition);
        assertThat(graph.successors(assignment)).containsExactly(finalReturn);
        assertThat(graph.predecessors(graph.exit())).containsExactlyInAnyOrder(branchReturnPoint, finalReturn);
    }

    @Test
    @DisplayName("An empty body connects entry directly to exit")
    void emptyBodyConnectsEntryAndExit() {
        // Arrange
        SubroutineNode checked = checkedSubroutine("return;");
        SubroutineNode subroutine = new SubroutineNode(
                checked.subroutineSymbol(),
                checked.parameters(),
                checked.localDeclarations(),
                new StatementBlockNode(List.of()));

        // Act
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);

        // Assert
        assertThat(graph.points()).containsExactly(graph.entry(), graph.exit());
        assertThat(graph.successors(graph.entry())).containsExactly(graph.exit());
        assertThat(graph.predecessors(graph.exit())).containsExactly(graph.entry());
    }

    @Test
    @DisplayName("Equal statements have distinct points and graph edges are immutable")
    void preservesDistinctOccurrencesAndImmutableEdges() {
        // Arrange
        SubroutineNode subroutine = checkedSubroutine("let x = 1; let x = 1; return;");
        List<StatementNode> statements = subroutine.body().statements();

        // Act
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);
        ControlFlowPoint first = pointFor(graph, statements.get(0));
        ControlFlowPoint second = pointFor(graph, statements.get(1));
        ControlFlowGraph otherGraph = ControlFlowGraphBuilder.build(subroutine);

        Throwable edgesMutationFailure =
                catchThrowable(() -> graph.successors(first).clear());
        Throwable foreignPointFailure = catchThrowable(() -> graph.successors(otherGraph.entry()));

        // Assert
        assertThat(statements.get(0)).isEqualTo(statements.get(1)).isNotSameAs(statements.get(1));
        assertThat(first).isNotSameAs(second);
        assertThat(graph.successors(first)).containsExactly(second);
        assertThat(edgesMutationFailure).isInstanceOf(UnsupportedOperationException.class);
        assertThat(foreignPointFailure).isInstanceOf(IllegalArgumentException.class);
    }

    /** Finds a program point by AST identity so equal statement occurrences remain separate. */
    private ControlFlowPoint pointFor(ControlFlowGraph graph, StatementNode statement) {
        return graph.points().stream()
                .filter(point -> point.statement().orElse(null) == statement)
                .findFirst()
                .orElseThrow();
    }

    /** Builds checked ASTs with resolved local symbols through the normal compiler. */
    private SubroutineNode checkedSubroutine(String body) {
        String sourceCode = "class Example { function void run() { var int x; " + body + " } }";
        SourceDocument source = new SourceDocument("Example.jack", sourceCode);
        JackAstCompilationResult.Success result = (JackAstCompilationResult.Success)
                CompilerTestFactory.jackCompiler().compile(List.of(source), CompilationObserver.NONE);
        return result.classes().getFirst().subroutines().getFirst();
    }
}
