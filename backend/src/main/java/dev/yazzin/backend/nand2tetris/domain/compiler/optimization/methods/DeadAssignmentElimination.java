package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraph;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraphBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowPoint;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper.AstRewriter;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.Operator;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite.StatementReplacement;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Set;

/** Removes one dead local assignment from a checked class AST. */
public final class DeadAssignmentElimination {
    private final AstRewriter astRewriter = new AstRewriter();

    /** Analyzes each subroutine and removes the first safe dead assignment. */
    public Optional<AstOptimizationStep> eliminateFirst(ClassNode classNodeToOptimize) {
        for (SubroutineNode subroutine : classNodeToOptimize.subroutines()) {
            Optional<AstOptimizationStep> step = eliminateFirstInSubroutine(classNodeToOptimize, subroutine);
            if (step.isPresent()) {
                return step;
            }
        }
        return Optional.empty();
    }

    /** Matches each reachable statement to its live OUT variables. */
    private Optional<AstOptimizationStep> eliminateFirstInSubroutine(
            ClassNode classNodeToOptimize, SubroutineNode subroutine) {
        // Build the CFG for the current subroutine AST.
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);

        // Compute live variables after each reachable CFG point.
        Map<ControlFlowPoint, Set<VariableSymbol>> outByPoint = LivenessAnalysis.analyzeOut(graph);

        // Match each AST statement to its CFG point's OUT set.
        Map<StatementNode, Set<VariableSymbol>> outByStatement = mapOutToStatements(graph, outByPoint);

        // Keep the path to the first removable assignment in AST order.
        List<AstNode> path = new ArrayList<>(List.of(classNodeToOptimize, subroutine));
        return findDeadAssignment(subroutine.body(), path, outByStatement);
    }

    /** Uses statement identity so equal statements retain separate OUT sets. */
    private Map<StatementNode, Set<VariableSymbol>> mapOutToStatements(
            ControlFlowGraph graph, Map<ControlFlowPoint, Set<VariableSymbol>> outByPoint) {
        Map<StatementNode, Set<VariableSymbol>> outByStatement = new IdentityHashMap<>();
        for (ControlFlowPoint point : graph.points()) {
            if (!outByPoint.containsKey(point) || point.statement().isEmpty()) {
                continue;
            }
            outByStatement.put(point.statement().orElseThrow(), outByPoint.get(point));
        }
        return outByStatement;
    }

    /** Searches reachable statements in AST order and retains the path for rewriting. */
    private Optional<AstOptimizationStep> findDeadAssignment(
            AstNode node, List<AstNode> path, Map<StatementNode, Set<VariableSymbol>> outByStatement) {
        // Unreachable statements have no OUT set in this analysis.
        if (node instanceof StatementNode statement && !outByStatement.containsKey(statement)) {
            return Optional.empty();
        }

        // Keep the path so the rewriter can remove the exact statement.
        path.add(node);
        Optional<AstOptimizationStep> step = eliminateDeadAssignment(node, path, outByStatement);
        if (step.isPresent()) {
            return step;
        }

        // Search nested statements in AST order.
        for (AstNode child : node.children()) {
            Optional<AstOptimizationStep> childStep = findDeadAssignment(child, path, outByStatement);
            if (childStep.isPresent()) {
                return childStep;
            }
        }
        path.removeLast();
        return Optional.empty();
    }

    /** Removes an assignment only when its result is dead and its expression can be discarded. */
    private Optional<AstOptimizationStep> eliminateDeadAssignment(
            AstNode node, List<AstNode> path, Map<StatementNode, Set<VariableSymbol>> outByStatement) {
        if (!(node instanceof LetStatementNode assignment)) {
            return Optional.empty();
        }

        // Keep field, static and array-element writes.
        VariableSymbol target = assignment.target().variableSymbol();
        if (target.kind() != VariableKind.LOCAL
                || assignment.target().arrayIndex().isPresent()) {
            return Optional.empty();
        }

        // Keep live results and expressions that are not known to be safe.
        if (outByStatement.get(assignment).contains(target) || !isDiscardable(assignment.assignedExpression())) {
            return Optional.empty();
        }

        // An empty replacement records the statement's removal in the trace.
        String explanation = ("Remove the assignment to '%s' because the assigned value is never read "
                        + "and the expression can be safely discarded.")
                .formatted(target.variableName());
        return astRewriter.rewrite(
                path,
                OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION,
                explanation,
                new StatementReplacement(assignment, List.of()));
    }

    /** Keeps expressions unless their evaluation is known to be safe to discard. */
    private boolean isDiscardable(ExpressionNode expression) {
        // Constants and variable reads have no effects of their own.
        if (expression instanceof IntegerLiteralNode
                || expression instanceof KeywordConstantNode
                || expression instanceof VariableReferenceNode) {
            return true;
        }
        if (expression instanceof UnaryExpressionNode unary) {
            return isDiscardable(unary.operand());
        }
        if (expression instanceof BinaryExpressionNode binary) {
            return isDiscardableBinary(binary);
        }
        if (expression instanceof ArrayAccessNode array) {
            // Constant-index reads are assumed to have no observable effects or failures.
            return isConstantArrayIndex(array.indexExpression());
        }

        // Keep unsupported expressions unless they are known to be safe.
        return false;
    }

    /** Keeps division unless its divisor is known to be nonzero. */
    private boolean isDiscardableBinary(BinaryExpressionNode binary) {
        Operator operator = binary.operator().operator();
        if (operator == Operator.DIVIDE && !hasNonzeroConstantDivisor(binary)) {
            return false;
        }
        // Math.multiply and Math.divide follow their specifications without additional effects.
        return isDiscardable(binary.left()) && isDiscardable(binary.right());
    }

    /** Accepts constant indexes without calls, array reads or unsafe division. */
    private boolean isConstantArrayIndex(ExpressionNode expression) {
        if (expression instanceof IntegerLiteralNode) {
            return true;
        }
        if (expression instanceof UnaryExpressionNode unary) {
            return isConstantArrayIndex(unary.operand());
        }
        if (expression instanceof BinaryExpressionNode binary) {
            return isConstantArrayIndexBinary(binary);
        }
        return false;
    }

    /** Constant index expressions keep division with unknown or zero divisors. */
    private boolean isConstantArrayIndexBinary(BinaryExpressionNode binary) {
        if (binary.operator().operator() == Operator.DIVIDE && !hasNonzeroConstantDivisor(binary)) {
            return false;
        }
        return isConstantArrayIndex(binary.left()) && isConstantArrayIndex(binary.right());
    }

    /** Keeps division unless its constant divisor is not zero. */
    private boolean hasNonzeroConstantDivisor(BinaryExpressionNode division) {
        OptionalInt divisor = constantWordValue(division.right());
        return divisor.isPresent() && divisor.getAsInt() != 0;
    }

    /** Reads literal and unary constants using 16-bit JACK values. */
    private OptionalInt constantWordValue(ExpressionNode expression) {
        if (expression instanceof IntegerLiteralNode literal) {
            return OptionalInt.of((short) literal.literalValue());
        }
        if (!(expression instanceof UnaryExpressionNode unary)) {
            return OptionalInt.empty();
        }
        OptionalInt operand = constantWordValue(unary.operand());
        if (operand.isEmpty()) {
            return OptionalInt.empty();
        }
        return switch (unary.operator().operator()) {
            case NEGATE -> OptionalInt.of((short) -operand.getAsInt());
            case NOT -> OptionalInt.of((short) ~operand.getAsInt());
            default -> OptionalInt.empty();
        };
    }
}
