package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraph;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowPoint;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.Set;

/** Computes live local variables before and after reachable CFG points. */
final class LivenessAnalysis {
    private final ControlFlowGraph graph;
    // IN and OUT hold live local variables before and after each CFG point.
    private final Map<ControlFlowPoint, Set<VariableSymbol>> inByPoint = new IdentityHashMap<>();
    private final Map<ControlFlowPoint, Set<VariableSymbol>> outByPoint = new IdentityHashMap<>();

    /** Keeps IN and OUT local to one subroutine analysis. */
    private LivenessAnalysis(ControlFlowGraph graph) {
        this.graph = graph;
    }

    /** Returns the live variables after each reachable point. */
    static Map<ControlFlowPoint, Set<VariableSymbol>> analyzeOut(ControlFlowGraph graph) {
        return new LivenessAnalysis(graph).computeOut();
    }

    /** Solves IN and OUT backwards until no IN set changes. */
    private Map<ControlFlowPoint, Set<VariableSymbol>> computeOut() {
        // Exclude statements that cannot be reached from the subroutine entry.
        Set<ControlFlowPoint> reachablePoints = findReachablePoints();

        // Start with no live variables and add uses until the sets stabilize.
        for (ControlFlowPoint point : reachablePoints) {
            inByPoint.put(point, Set.of());
            outByPoint.put(point, Set.of());
        }

        // Analyze every reachable point, including loops without a path to exit.
        Queue<ControlFlowPoint> pendingPoints =
                new ArrayDeque<>(reachablePoints.stream().toList().reversed());

        // A changed IN set can make variables live at earlier points.
        while (!pendingPoints.isEmpty()) {
            ControlFlowPoint point = pendingPoints.remove();
            List<ControlFlowPoint> pointsToRevisit = updateInAndOut(point);
            pendingPoints.addAll(pointsToRevisit);
        }
        return outByPoint;
    }

    /** Finds reachable points without assuming every path reaches exit. */
    private Set<ControlFlowPoint> findReachablePoints() {
        Set<ControlFlowPoint> reachablePoints = new LinkedHashSet<>();
        Queue<ControlFlowPoint> pendingPoints = new ArrayDeque<>(List.of(graph.entry()));
        while (!pendingPoints.isEmpty()) {
            ControlFlowPoint point = pendingPoints.remove();

            // Visit each point once, even when a loop leads back to it.
            if (!reachablePoints.add(point)) {
                continue;
            }
            pendingPoints.addAll(graph.successors(point));
        }
        return reachablePoints;
    }

    /** Returns predecessors to revisit when IN changes. */
    private List<ControlFlowPoint> updateInAndOut(ControlFlowPoint point) {
        // OUT is the union of the successors' IN sets.
        Set<VariableSymbol> out = findSuccessorInUnion(point);
        outByPoint.put(point, out);

        // IN contains USE and values in OUT that DEF does not overwrite.
        Set<VariableSymbol> in = new HashSet<>(out);
        point.assignedVariable().ifPresent(in::remove);
        point.readVariables().stream()
                .filter(variable -> variable.kind() == VariableKind.LOCAL)
                .forEach(in::add);
        Set<VariableSymbol> previousIn = inByPoint.put(point, Set.copyOf(in));

        // A changed IN can affect the OUT sets of reached predecessors.
        if (!in.equals(previousIn)) {
            return graph.predecessors(point).stream()
                    .filter(inByPoint::containsKey)
                    .toList();
        }
        return List.of();
    }

    /** Joins the IN sets of all reachable successors. */
    private Set<VariableSymbol> findSuccessorInUnion(ControlFlowPoint point) {
        Set<VariableSymbol> out = new HashSet<>();
        for (ControlFlowPoint successor : graph.successors(point)) {
            out.addAll(inByPoint.getOrDefault(successor, Set.of()));
        }
        return Set.copyOf(out);
    }
}
