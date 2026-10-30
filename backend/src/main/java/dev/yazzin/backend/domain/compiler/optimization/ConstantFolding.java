package dev.yazzin.backend.domain.compiler.optimization;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.*;
import dev.yazzin.backend.domain.model.compiler.ast.types.KeywordConstant;
import dev.yazzin.backend.domain.model.compiler.ast.types.Operator;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationStep;
import dev.yazzin.backend.domain.model.compiler.optimization.AstRewrite;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Finds one constant expression and replaces it while retaining the path to its class. */
public final class ConstantFolding {
    private final AstRewriter astRewriter = new AstRewriter();
    /** Searches children first so nested expressions become separate, ordered optimization steps. */
    public Optional<AstOptimizationStep> foldFirst(ClassNode classNodeToOptimize) {
        return findFoldableExpression(classNodeToOptimize, new ArrayList<>());
    }

    /** Tracks the actual node objects while searching so the rewriter can rebuild their ancestors. */
    private Optional<AstOptimizationStep> findFoldableExpression(AstNode node, List<AstNode> path) {
        path.add(node);
        for (AstNode child : node.children()) {
            Optional<AstOptimizationStep> childStep = findFoldableExpression(child, path);
            if (childStep.isPresent()) {
                return childStep;
            }
        }
        Optional<AstOptimizationStep> step = foldExpression(node, path);
        path.removeLast();
        return step;
    }

    /** Replaces one constant expression while recording its original root and class path. */
    private Optional<AstOptimizationStep> foldExpression(AstNode node, List<AstNode> path) {
        if (!(node instanceof ExpressionNode expression)) {
            return Optional.empty();
        }
        Optional<ExpressionNode> replacement = evaluateConstantExpression(expression);
        if (replacement.isEmpty()) {
            return Optional.empty();
        }
        return astRewriter.rewrite(
                path,
                OptimizationRule.CONSTANT_FOLDING,
                "Evaluate an expression with constant operands.",
                new AstRewrite.ExpressionReplacement(expression, replacement.orElseThrow()));
    }

    /** Selects only operations whose operands can be evaluated without reading program state. */
    private Optional<ExpressionNode> evaluateConstantExpression(ExpressionNode expression) {
        if (expression instanceof BinaryExpressionNode binary) {
            return evaluateBinaryExpression(binary);
        }
        if (expression instanceof UnaryExpressionNode unary
                && unary.operator().operator() == Operator.NOT
                && unary.operand() instanceof KeywordConstantNode keyword) {
            return booleanValue(keyword).flatMap(value -> booleanResult(!value));
        }
        return Optional.empty();
    }

    /** Keeps boolean keywords separate from integers because their bit patterns differ in JACK. */
    private Optional<ExpressionNode> evaluateBinaryExpression(BinaryExpressionNode binary) {
        if (binary.left() instanceof IntegerLiteralNode left && binary.right() instanceof IntegerLiteralNode right) {
            return evaluate(binary, left.literalValue(), right.literalValue());
        }
        if (binary.left() instanceof KeywordConstantNode left && binary.right() instanceof KeywordConstantNode right) {
            return booleanValue(left)
                    .flatMap(leftValue -> booleanValue(right)
                            .flatMap(rightValue ->
                                    evaluateBooleanOperands(binary.operator().operator(), leftValue, rightValue)));
        }
        return Optional.empty();
    }

    /** Excludes null and this because they are references rather than boolean values. */
    private Optional<Boolean> booleanValue(KeywordConstantNode keyword) {
        return switch (keyword.constant()) {
            case TRUE -> Optional.of(true);
            case FALSE -> Optional.of(false);
            default -> Optional.empty();
        };
    }

    /** Evaluates boolean operands using JACK's zero and minus-one bit patterns. */
    private Optional<ExpressionNode> evaluateBooleanOperands(Operator operator, boolean left, boolean right) {
        return switch (operator) {
            case AND -> booleanResult(left & right);
            case OR -> booleanResult(left | right);
            case EQUAL -> booleanResult(left == right);
            default -> Optional.empty();
        };
    }

    /** Avoids folding division by zero or results that cannot be written as JACK integer literals. */
    private Optional<ExpressionNode> evaluate(BinaryExpressionNode expression, int left, int right) {
        return switch (expression.operator().operator()) {
            case ADD -> integerResult(left + right);
            case SUBTRACT -> integerResult(left - right);
            case MULTIPLY -> integerResult(left * right);
            case DIVIDE -> right == 0 ? Optional.empty() : integerResult(left / right);
            case AND -> integerResult(left & right);
            case OR -> integerResult(left | right);
            case LESS_THAN -> booleanResult(left < right);
            case GREATER_THAN -> booleanResult(left > right);
            case EQUAL -> booleanResult(left == right);
            default -> Optional.empty();
        };
    }

    /** Keeps generated JACK within the range accepted for an integer literal. */
    private Optional<ExpressionNode> integerResult(int value) {
        return value >= 0 && value <= 32767 ? Optional.of(new IntegerLiteralNode(value)) : Optional.empty();
    }

    /** Uses JACK keywords because boolean true has the VM value minus one. */
    private Optional<ExpressionNode> booleanResult(boolean value) {
        return Optional.of(new KeywordConstantNode(value ? KeywordConstant.TRUE : KeywordConstant.FALSE));
    }
}
