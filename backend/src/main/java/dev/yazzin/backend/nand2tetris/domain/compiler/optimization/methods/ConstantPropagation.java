package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraph;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraphBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowPoint;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper.AstRewriter;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.KeywordConstant;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.Operator;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite.ExpressionReplacement;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.JackType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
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
            Optional<AstOptimizationStep> step = propagateFirstConstantInSubroutine(classNodeToOptimize, subroutine);
            if (step.isPresent()) {
                return step;
            }
        }
        return Optional.empty();
    }

    /** Uses the subroutine's CFG values to find one constant to propagate. */
    private Optional<AstOptimizationStep> propagateFirstConstantInSubroutine(
            ClassNode classNodeToOptimize, SubroutineNode subroutine) {
        // Build the control flow graph for this subroutine.
        ControlFlowGraph graph = ControlFlowGraphBuilder.build(subroutine);

        // Compute known local values before each reachable statement.
        Map<ControlFlowPoint, Map<VariableSymbol, Integer>> inValuesByPoint =
                ConstantPropagationAnalysis.analyzeInValues(graph);

        // Match each reachable AST statement to its CFG point's input values.
        Map<StatementNode, Map<VariableSymbol, Integer>> inValuesByStatement =
                mapInValuesToStatements(graph, inValuesByPoint);

        // Find the first variable reference that can be replaced in AST order.
        List<AstNode> path = new ArrayList<>(List.of(classNodeToOptimize, subroutine));
        return propagateFirstConstantInAst(subroutine.body(), path, inValuesByStatement, null);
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

    /** Replaces the first eligible variable reference with its known IN value. */
    private Optional<AstOptimizationStep> propagateFirstConstantInAst(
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

        // Keep the AST path so the rewriter can replace the exact variable reference.
        path.add(node);
        Optional<AstOptimizationStep> replacement = propagateConstantAtNode(node, path, inValues);
        if (replacement.isPresent()) {
            return replacement;
        }
        // Nested statements select their own IN values during the search.
        for (AstNode child : node.children()) {
            Optional<AstOptimizationStep> step =
                    propagateFirstConstantInAst(child, path, inValuesByStatement, inValues);
            if (step.isPresent()) {
                return step;
            }
        }
        path.removeLast();
        return Optional.empty();
    }

    /** Replaces a scalar local variable reference with its known constant value. */
    private Optional<AstOptimizationStep> propagateConstantAtNode(
            AstNode node, List<AstNode> path, Map<VariableSymbol, Integer> inValues) {
        // Only variable references with values from the enclosing statement can be replaced.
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

        // Rebuild the AST along the path and record the replacement as an optimization step.
        String constantText = ConstantExpressionText.format(constant);
        String explanation = "Replace '%s' with '%s' because it has this value on every path to this point."
                .formatted(symbol.variableName(), constantText);
        return astRewriter.rewrite(
                path,
                OptimizationRule.CONSTANT_PROPAGATION,
                explanation,
                new ExpressionReplacement(reference, constant));
    }

    /** Renders known words as valid JACK expressions, including the minimum signed value. */
    private ExpressionNode createConstantExpression(VariableSymbol symbol, int value) {
        // JACK represents false as 0 and true as -1.
        if (symbol.type().equals(JackType.BOOLEAN) && (value == 0 || value == -1)) {
            return new KeywordConstantNode(value == 0 ? KeywordConstant.FALSE : KeywordConstant.TRUE);
        }
        if (value >= 0) {
            return new IntegerLiteralNode(value);
        }
        // 32768 is not a valid JACK integer literal, so use ~32767 for -32768.
        if (value == Short.MIN_VALUE) {
            return new UnaryExpressionNode(new OperatorNode(Operator.NOT), new IntegerLiteralNode(32767));
        }
        // Other negative values use a valid positive literal with unary negation.
        return new UnaryExpressionNode(new OperatorNode(Operator.NEGATE), new IntegerLiteralNode(-value));
    }
}
