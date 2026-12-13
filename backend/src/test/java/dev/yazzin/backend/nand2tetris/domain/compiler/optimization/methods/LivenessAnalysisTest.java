package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraph;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraphBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowPoint;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.StatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.SubroutineNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.WhileStatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Computing local variable liveness")
class LivenessAnalysisTest {
    @Test
    @DisplayName("Live-out variable sets follow reads and writes across straight-line statements")
    void computesStraightLineOutSets() {
        // Arrange
        SubroutineNode subroutine = checkedSubroutine("let x = 5; let y = x + 3; return y;");
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);
        VariableSymbol x = subroutine.localDeclarations().get(0).variableSymbol();
        VariableSymbol y = subroutine.localDeclarations().get(1).variableSymbol();
        List<StatementNode> statements = subroutine.body().statements();

        // Act
        Map<ControlFlowPoint, Set<VariableSymbol>> out = LivenessAnalysis.analyzeOut(graph);

        // Assert
        assertThat(out.get(pointFor(graph, statements.get(0)))).containsExactly(x);
        assertThat(out.get(pointFor(graph, statements.get(1)))).containsExactly(y);
        assertThat(out.get(pointFor(graph, statements.get(2)))).isEmpty();
    }

    @Test
    @DisplayName("Loop back edges keep values live for subsequent iterations")
    void computesLoopFixedPoint() {
        // Arrange
        SubroutineNode subroutine = checkedSubroutine("let x = 1; while (flag) { let x = x + 1; } return 0;");
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);
        VariableSymbol x = subroutine.localDeclarations().get(0).variableSymbol();
        WhileStatementNode loop =
                (WhileStatementNode) subroutine.body().statements().get(1);

        // Act
        Map<ControlFlowPoint, Set<VariableSymbol>> out = LivenessAnalysis.analyzeOut(graph);

        // Assert
        assertThat(out.get(pointFor(graph, loop.body().statements().getFirst())))
                .contains(x);
        assertThat(out.get(pointFor(graph, subroutine.body().statements().getFirst())))
                .contains(x);
    }

    /** Finds the point for the exact statement occurrence. */
    private ControlFlowPoint pointFor(ControlFlowGraph graph, StatementNode statement) {
        return graph.points().stream()
                .filter(point -> point.statement().orElse(null) == statement)
                .findFirst()
                .orElseThrow();
    }

    /** Creates checked ASTs with resolved local symbols. */
    private SubroutineNode checkedSubroutine(String statements) {
        String source = JackSourceTestFactory.optimizationProgram("dead-assignment", "DeadAssignment.jack")
                .sourceCode()
                .replace("return 0; // TEST_STATEMENTS", statements);
        JackAstCompilationResult.Success result = (JackAstCompilationResult.Success) CompilerTestFactory.jackCompiler()
                .compile(List.of(new SourceDocument("DeadAssignment.jack", source)), CompilationObserver.NONE);
        return result.classes().getFirst().subroutines().getFirst();
    }
}
