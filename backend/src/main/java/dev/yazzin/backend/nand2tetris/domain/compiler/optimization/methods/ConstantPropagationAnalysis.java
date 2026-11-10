package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraph;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowPoint;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.KeywordConstant;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.Operator;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.OptionalInt;
import java.util.Queue;

/** Computes known local values before each reachable CFG point. */
final class ConstantPropagationAnalysis {
    private final ControlFlowGraph graph;
    // IN and OUT map each CFG point to its known local values.
    private final Map<ControlFlowPoint, Map<VariableSymbol, Integer>> inValuesByPoint = new IdentityHashMap<>();
    private final Map<ControlFlowPoint, Map<VariableSymbol, Integer>> outValuesByPoint = new IdentityHashMap<>();

    /** Keeps analysis state local to one subroutine snapshot. */
    private ConstantPropagationAnalysis(ControlFlowGraph graph) {
        this.graph = graph;
    }

    /** Solves the CFG until all reachable local values are stable. */
    static Map<ControlFlowPoint, Map<VariableSymbol, Integer>> analyzeInValues(ControlFlowGraph graph) {
        return new ConstantPropagationAnalysis(graph).computeInValues();
    }

    /** Revisits successors until their values stop changing. */
    private Map<ControlFlowPoint, Map<VariableSymbol, Integer>> computeInValues() {
        // Local variables start at zero at the subroutine entry.
        outValuesByPoint.put(graph.entry(), initializeLocalValues());

        // Start with the points reachable from the entry.
        Queue<ControlFlowPoint> pendingPoints = new ArrayDeque<>(graph.successors(graph.entry()));

        // Revisit successors whenever a point's output changes.
        while (!pendingPoints.isEmpty()) {
            ControlFlowPoint point = pendingPoints.remove();
            List<ControlFlowPoint> pointsToRevisit = updatePointValues(point);
            pendingPoints.addAll(pointsToRevisit);
        }

        return inValuesByPoint;
    }

    /** JACK initializes scalar locals to zero before the first statement. */
    private Map<VariableSymbol, Integer> initializeLocalValues() {
        Map<VariableSymbol, Integer> initialValues = new HashMap<>();
        for (VariableDeclarationNode declaration : graph.subroutine().localDeclarations()) {
            VariableSymbol symbol = declaration.variableSymbol();
            if (symbol.type().isClassType()) {
                continue;
            }
            initialValues.put(symbol, 0);
        }
        return Map.copyOf(initialValues);
    }

    /** Returns successors to revisit when a point's output changes. */
    private List<ControlFlowPoint> updatePointValues(ControlFlowPoint point) {
        // IN contains the values shared by the reached predecessors' OUT maps.
        Map<VariableSymbol, Integer> inValues = mergePredecessorOutValues(point);
        inValuesByPoint.put(point, inValues);

        // Apply this statement to IN to obtain its OUT values.
        Map<VariableSymbol, Integer> outValues = applyStatementToInValues(point, inValues);
        Map<VariableSymbol, Integer> previousOutValues = outValuesByPoint.put(point, outValues);

        // Successors must be revisited when their predecessor's OUT changes.
        if (!outValues.equals(previousOutValues)) {
            return graph.successors(point);
        }
        return List.of();
    }

    /** Missing points are unreachable and missing values are unknown. */
    private Map<VariableSymbol, Integer> mergePredecessorOutValues(ControlFlowPoint point) {
        Map<VariableSymbol, Integer> mergedInValues = null;
        for (ControlFlowPoint predecessor : graph.predecessors(point)) {
            Map<VariableSymbol, Integer> predecessorOutValues = outValuesByPoint.get(predecessor);

            // Skip predecessors without an output yet.
            if (predecessorOutValues == null) {
                continue;
            }

            // Start with the known values of the first reached path.
            if (mergedInValues == null) {
                mergedInValues = predecessorOutValues;
                continue;
            }

            // Keep only values shared with this path.
            mergedInValues = findMatchingConstantValues(mergedInValues, predecessorOutValues);
        }
        if (mergedInValues == null) {
            throw new IllegalStateException("Reached point has no reached predecessor");
        }
        return Map.copyOf(mergedInValues);
    }

    /** Returns values known on both paths. */
    private Map<VariableSymbol, Integer> findMatchingConstantValues(
            Map<VariableSymbol, Integer> currentInValues, Map<VariableSymbol, Integer> predecessorOutValues) {
        Map<VariableSymbol, Integer> mergedInValues = new HashMap<>();
        for (VariableSymbol variable : currentInValues.keySet()) {
            Integer mergedValue = currentInValues.get(variable);
            Integer predecessorOutValue = predecessorOutValues.get(variable);

            if (mergedValue.equals(predecessorOutValue)) {
                mergedInValues.put(variable, mergedValue);
            }
        }
        return mergedInValues;
    }

    /** Updates a local scalar only for a direct assignment to that variable. */
    private Map<VariableSymbol, Integer> applyStatementToInValues(
            ControlFlowPoint point, Map<VariableSymbol, Integer> inValues) {
        // Other statements do not change tracked local values.
        if (!(point.statement().orElse(null) instanceof LetStatementNode assignment)) {
            return inValues;
        }
        VariableSymbol target = assignment.target().variableSymbol();
        // Track scalar locals only, not object references or array elements.
        if (target.kind() != VariableKind.LOCAL
                || target.type().isClassType()
                || assignment.target().arrayIndex().isPresent()) {
            return inValues;
        }
        Map<VariableSymbol, Integer> outValues = new HashMap<>(inValues);
        // Evaluate supported constant expressions using values from before the statement.
        // Other optimization rules for evaluation of more complex statement simplify the AST in separate steps.
        OptionalInt value = evaluateConstantExpression(assignment.assignedExpression(), inValues);
        if (value.isPresent()) {
            outValues.put(target, value.getAsInt());
        } else {
            // An unknown assignment invalidates the previously known value.
            outValues.remove(target);
        }
        return Map.copyOf(outValues);
    }

    /** Evaluates pure expressions using known 16-bit local values. */
    private OptionalInt evaluateConstantExpression(ExpressionNode expression, Map<VariableSymbol, Integer> values) {
        if (expression instanceof IntegerLiteralNode literal) {
            return OptionalInt.of((short) literal.literalValue());
        }
        if (expression instanceof KeywordConstantNode keyword) {
            return evaluateBooleanKeyword(keyword.constant());
        }
        if (expression instanceof VariableReferenceNode reference) {
            Integer value = values.get(reference.variableSymbol());
            return value == null ? OptionalInt.empty() : OptionalInt.of(value);
        }
        if (expression instanceof UnaryExpressionNode unary) {
            return evaluateUnaryExpression(unary, values);
        }
        if (expression instanceof BinaryExpressionNode binary) {
            return evaluateBinaryExpression(binary, values);
        }
        return OptionalInt.empty();
    }

    /** Uses VM word values for JACK boolean keywords. */
    private OptionalInt evaluateBooleanKeyword(KeywordConstant keyword) {
        return switch (keyword) {
            case TRUE -> OptionalInt.of(-1);
            case FALSE -> OptionalInt.of(0);
            default -> OptionalInt.empty();
        };
    }

    /** Applies unary operations with VM word wrapping. */
    private OptionalInt evaluateUnaryExpression(UnaryExpressionNode expression, Map<VariableSymbol, Integer> values) {
        OptionalInt operand = evaluateConstantExpression(expression.operand(), values);
        if (operand.isEmpty()) {
            return OptionalInt.empty();
        }
        return switch (expression.operator().operator()) {
            case NEGATE -> OptionalInt.of((short) -operand.getAsInt());
            case NOT -> OptionalInt.of((short) ~operand.getAsInt());
            default -> OptionalInt.empty();
        };
    }

    /** Leaves unknown operands and division by zero unknown. */
    private OptionalInt evaluateBinaryExpression(BinaryExpressionNode expression, Map<VariableSymbol, Integer> values) {
        OptionalInt left = evaluateConstantExpression(expression.left(), values);
        OptionalInt right = evaluateConstantExpression(expression.right(), values);
        if (left.isEmpty() || right.isEmpty()) {
            return OptionalInt.empty();
        }
        return evaluateBinaryOperator(expression.operator().operator(), left.getAsInt(), right.getAsInt());
    }

    /** Evaluates supported word operations with JACK boolean values. */
    private OptionalInt evaluateBinaryOperator(Operator operator, int left, int right) {
        return switch (operator) {
            case ADD -> OptionalInt.of((short) (left + right));
            case SUBTRACT -> OptionalInt.of((short) (left - right));
            case MULTIPLY -> OptionalInt.of((short) (left * right));
            case DIVIDE -> right == 0 ? OptionalInt.empty() : OptionalInt.of((short) (left / right));
            case AND -> OptionalInt.of((short) (left & right));
            case OR -> OptionalInt.of((short) (left | right));
            case EQUAL -> OptionalInt.of(left == right ? -1 : 0);
            case LESS_THAN -> OptionalInt.of(left < right ? -1 : 0);
            case GREATER_THAN -> OptionalInt.of(left > right ? -1 : 0);
            default -> OptionalInt.empty();
        };
    }
}
