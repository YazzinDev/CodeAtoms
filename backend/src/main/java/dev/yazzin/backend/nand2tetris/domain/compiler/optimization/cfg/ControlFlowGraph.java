package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.SubroutineNode;
import java.util.List;
import java.util.Map;

/** Holds the execution paths of one subroutine for local data-flow analysis. */
public final class ControlFlowGraph {
    private final SubroutineNode subroutine;
    private final ControlFlowPoint entry;
    private final ControlFlowPoint exit;
    private final List<ControlFlowPoint> points;
    private final Map<ControlFlowPoint, List<ControlFlowPoint>> successors;
    private final Map<ControlFlowPoint, List<ControlFlowPoint>> predecessors;

    ControlFlowGraph(
            SubroutineNode subroutine,
            ControlFlowPoint entry,
            ControlFlowPoint exit,
            List<ControlFlowPoint> points,
            Map<ControlFlowPoint, List<ControlFlowPoint>> successors,
            Map<ControlFlowPoint, List<ControlFlowPoint>> predecessors) {
        this.subroutine = subroutine;
        this.entry = entry;
        this.exit = exit;
        this.points = List.copyOf(points);
        this.successors = Map.copyOf(successors);
        this.predecessors = Map.copyOf(predecessors);
    }

    /** Returns the analyzed subroutine. */
    public SubroutineNode subroutine() {
        return subroutine;
    }

    /** Marks the subroutine entry. */
    public ControlFlowPoint entry() {
        return entry;
    }

    /** Marks the subroutine exit. */
    public ControlFlowPoint exit() {
        return exit;
    }

    /** Includes unreachable program points. */
    public List<ControlFlowPoint> points() {
        return points;
    }

    /** Returns outgoing paths. */
    public List<ControlFlowPoint> successors(ControlFlowPoint point) {
        List<ControlFlowPoint> result = successors.get(point);
        if (result == null) {
            throw new IllegalArgumentException("Point does not belong to this control flow graph");
        }
        return result;
    }

    /** Returns incoming paths. */
    public List<ControlFlowPoint> predecessors(ControlFlowPoint point) {
        List<ControlFlowPoint> result = predecessors.get(point);
        if (result == null) {
            throw new IllegalArgumentException("Point does not belong to this control flow graph");
        }
        return result;
    }
}
