package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.IfStatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ReturnStatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.StatementBlockNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.StatementNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.SubroutineNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.WhileStatementNode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Builds a control flow graph for one subroutine. */
public final class ControlFlowGraphBuilder {
    private final Map<ControlFlowPoint, List<ControlFlowPoint>> successors = new LinkedHashMap<>();
    private final Map<ControlFlowPoint, List<ControlFlowPoint>> predecessors = new LinkedHashMap<>();
    private final ControlFlowPoint entry = addControlFlowPoint(ControlFlowPointKind.ENTRY, null);
    private final ControlFlowPoint exit = addControlFlowPoint(ControlFlowPointKind.EXIT, null);

    /** Keeps mutable construction state private to one graph. */
    private ControlFlowGraphBuilder() {}

    /** Creates a fresh graph for the current AST. */
    public static ControlFlowGraph build(SubroutineNode subroutine) {
        return new ControlFlowGraphBuilder().buildGraph(subroutine);
    }

    /** Connects the entry to the subroutine body. */
    private ControlFlowGraph buildGraph(SubroutineNode subroutine) {
        ControlFlowPoint bodyEntry = buildBlock(subroutine.body(), exit);
        connect(entry, bodyEntry);
        return new ControlFlowGraph(
                subroutine,
                entry,
                exit,
                List.copyOf(successors.keySet()),
                freezeEdges(successors),
                freezeEdges(predecessors));
    }

    /** Connects statements to their continuation. */
    private ControlFlowPoint buildBlock(StatementBlockNode block, ControlFlowPoint continuation) {
        ControlFlowPoint next = continuation;
        // Build backwards so each statement's successor is already known.
        for (StatementNode statement : block.statements().reversed()) {
            next = buildStatement(statement, next);
        }
        return next;
    }

    /** Connects each statement to its possible successors. */
    private ControlFlowPoint buildStatement(StatementNode statement, ControlFlowPoint continuation) {
        if (statement instanceof IfStatementNode conditional) {
            return buildConditional(conditional, continuation);
        }
        if (statement instanceof WhileStatementNode loop) {
            return buildLoop(loop, continuation);
        }
        ControlFlowPoint point = addControlFlowPoint(ControlFlowPointKind.STATEMENT, statement);
        connect(point, statement instanceof ReturnStatementNode ? exit : continuation);
        return point;
    }

    /** Connects both branches to their continuation. */
    private ControlFlowPoint buildConditional(IfStatementNode conditional, ControlFlowPoint continuation) {
        ControlFlowPoint condition = addControlFlowPoint(ControlFlowPointKind.CONDITION, conditional);
        ControlFlowPoint thenEntry = buildBlock(conditional.thenBlock(), continuation);
        ControlFlowPoint elseEntry = conditional
                .elseBlock()
                .map(block -> buildBlock(block, continuation))
                .orElse(continuation);
        connect(condition, thenEntry);
        connect(condition, elseEntry);
        return condition;
    }

    /** Connects the loop body and exit path. */
    private ControlFlowPoint buildLoop(WhileStatementNode loop, ControlFlowPoint continuation) {
        ControlFlowPoint condition = addControlFlowPoint(ControlFlowPointKind.CONDITION, loop);
        ControlFlowPoint bodyEntry = buildBlock(loop.body(), condition);
        connect(condition, bodyEntry);
        connect(condition, continuation);
        return condition;
    }

    /** Keeps equal statements at distinct program points. */
    private ControlFlowPoint addControlFlowPoint(ControlFlowPointKind kind, StatementNode statement) {
        ControlFlowPoint point = new ControlFlowPoint(kind, statement);
        successors.put(point, new ArrayList<>());
        predecessors.put(point, new ArrayList<>());
        return point;
    }

    /** Records each path once in both directions. */
    private void connect(ControlFlowPoint source, ControlFlowPoint target) {
        if (!successors.get(source).contains(target)) {
            successors.get(source).add(target);
            predecessors.get(target).add(source);
        }
    }

    /** Prevents changes to the graph's paths. */
    private Map<ControlFlowPoint, List<ControlFlowPoint>> freezeEdges(
            Map<ControlFlowPoint, List<ControlFlowPoint>> edges) {
        Map<ControlFlowPoint, List<ControlFlowPoint>> frozen = new LinkedHashMap<>();
        edges.forEach((point, adjacent) -> frozen.put(point, List.copyOf(adjacent)));
        return frozen;
    }
}
