package dev.yazzin.backend.domain.compiler.optimization.methods;

import dev.yazzin.backend.domain.compiler.optimization.cfg.ControlFlowGraph;
import dev.yazzin.backend.domain.compiler.optimization.cfg.ControlFlowGraphBuilder;
import dev.yazzin.backend.domain.compiler.optimization.cfg.ControlFlowPoint;
import dev.yazzin.backend.domain.compiler.optimization.helper.AstRewriter;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.ast.types.KeywordConstant;
import dev.yazzin.backend.domain.model.compiler.ast.types.Operator;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationStep;
import dev.yazzin.backend.domain.model.compiler.optimization.AstRewrite.ExpressionReplacement;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.symbol.JackType;
import dev.yazzin.backend.domain.model.compiler.symbol.VariableKind;
import dev.yazzin.backend.domain.model.compiler.symbol.VariableSymbol;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Replaces one known local variable use in a checked class AST. */
public final class ConstantPropagation {
    private final AstRewriter astRewriter = new AstRewriter();

    /** Rebuilds each subroutine analysis after every AST change. */
    public Optional<AstOptimizationStep> propagateFirst(ClassNode classNodeToOptimize) {
        for (SubroutineNode subroutine : classNodeToOptimize.subroutines()) {
            Optional<AstOptimizationStep> step = propagateFirstLocalReadInSubroutine(classNodeToOptimize, subroutine);
            if (step.isPresent()) {
                return step;
            }
        }
        return Optional.empty();
    }

    /** Uses the current subroutine's CFG values to find one replaceable local read. */
    private Optional<AstOptimizationStep> propagateFirstLocalReadInSubroutine(
            ClassNode classNodeToOptimize, SubroutineNode subroutine) {
        // Build the control flow graph for this subroutine.
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);

        // Compute known local values before each reachable statement.
        Map<ControlFlowPoint, Map<VariableSymbol, Integer>> inValuesByPoint =
                ConstantPropagationAnalysis.analyzeInValues(graph);

        // Match each reachable AST statement to its CFG point's input values.
        Map<StatementNode, Map<VariableSymbol, Integer>> inValuesByStatement =
                mapInValuesToStatements(graph, inValuesByPoint);

        // Find and replace the first known local read in AST order.
        List<AstNode> path = new ArrayList<>(List.of(classNodeToOptimize, subroutine));
        return replaceFirstKnownRead(subroutine.body(), path, inValuesByStatement, null);
    }

    /** Matches CFG points to exact AST occurrences rather than equal statement values. */
    private Map<StatementNode, Map<VariableSymbol, Integer>> mapInValuesToStatements(
            ControlFlowGraph graph, Map<ControlFlowPoint, Map<VariableSymbol, Integer>> inValuesByPoint) {
        Map<StatementNode, Map<VariableSymbol, Integer>> result = new IdentityHashMap<>();
        for (ControlFlowPoint point : graph.points()) {
            if (!inValuesByPoint.containsKey(point) || point.statement().isEmpty()) {
                continue;
            }
            result.put(point.statement().orElseThrow(), inValuesByPoint.get(point));
        }
        return result;
    }

    /** Replaces the first scalar local read with a known IN value. */
    private Optional<AstOptimizationStep> replaceFirstKnownRead(
            AstNode node,
            List<AstNode> path,
            Map<StatementNode, Map<VariableSymbol, Integer>> inValuesByStatement,
            Map<VariableSymbol, Integer> inValues) {
        // An unreachable statement has no IN values and cannot be optimized here.
        if (node instanceof StatementNode statement && !inValuesByStatement.containsKey(statement)) {
            return Optional.empty();
        }

        // Use the statement's IN values for its expressions, before it changes any local values.
        if (node instanceof StatementNode statement) {
            inValues = inValuesByStatement.get(statement);
        }

        // Keep the AST path so the rewriter can replace the exact local read.
        path.add(node);
        Optional<AstOptimizationStep> replacement = replaceKnownLocalRead(node, path, inValues);
        if (replacement.isPresent()) {
            return replacement;
        }
        // Nested statements select their own IN values during the search.
        for (AstNode child : node.children()) {
            Optional<AstOptimizationStep> step = replaceFirstKnownRead(child, path, inValuesByStatement, inValues);
            if (step.isPresent()) {
                return step;
            }
        }
        path.removeLast();
        return Optional.empty();
    }

    /** Replaces only scalar local reads with an established constant word. */
    private Optional<AstOptimizationStep> replaceKnownLocalRead(
            AstNode node, List<AstNode> path, Map<VariableSymbol, Integer> inValues) {
        if (!(node instanceof VariableReferenceNode reference) || inValues == null) {
            return Optional.empty();
        }
        VariableSymbol symbol = reference.variableSymbol();
        Integer value = inValues.get(symbol);

        // Only a scalar local with a known IN value can be replaced.
        if (symbol.kind() != VariableKind.LOCAL || symbol.type().isClassType() || value == null) {
            return Optional.empty();
        }
        ExpressionNode constant = createConstantExpression(symbol, value);
        return astRewriter.rewrite(
                path,
                OptimizationRule.CONSTANT_PROPAGATION,
                "Replace a local variable use with its known value.",
                new ExpressionReplacement(reference, constant));
    }

    /** Renders known words as valid JACK expressions, including the minimum signed value. */
    private ExpressionNode createConstantExpression(VariableSymbol symbol, int value) {
        if (symbol.type().equals(JackType.BOOLEAN) && (value == 0 || value == -1)) {
            return new KeywordConstantNode(value == 0 ? KeywordConstant.FALSE : KeywordConstant.TRUE);
        }
        if (value >= 0) {
            return new IntegerLiteralNode(value);
        }
        if (value == Short.MIN_VALUE) {
            return new UnaryExpressionNode(new OperatorNode(Operator.NOT), new IntegerLiteralNode(32767));
        }
        return new UnaryExpressionNode(new OperatorNode(Operator.NEGATE), new IntegerLiteralNode(-value));
    }
}
