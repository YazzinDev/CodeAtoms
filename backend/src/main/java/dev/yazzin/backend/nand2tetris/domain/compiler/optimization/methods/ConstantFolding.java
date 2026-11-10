package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper.AstRewriter;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.KeywordConstant;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.Operator;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;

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
        // Equal replacements create no step, so for example folding (~32767) cannot repeat forever.
        // See: (~32676) is -32768 evaluated, and would be replaced by (-32676), which is unchanged.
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
        if (expression instanceof UnaryExpressionNode unary) {
            return evaluateUnaryExpression(unary);
        }
        return Optional.empty();
    }

    /** Evaluates integer negation and bitwise complement without changing boolean keyword results. */
    private Optional<ExpressionNode> evaluateUnaryExpression(UnaryExpressionNode unary) {
        Operator operator = unary.operator().operator();
        if (operator == Operator.NOT && unary.operand() instanceof KeywordConstantNode keyword) {
            return booleanValue(keyword).flatMap(value -> booleanResult(!value));
        }
        OptionalInt operandValue = integerConstantValue(unary.operand());
        if (operandValue.isEmpty()) {
            return Optional.empty();
        }
        int value = operandValue.getAsInt();
        return switch (operator) {
            case NEGATE -> integerResult(-value);
            case NOT -> integerResult(~value);
            default -> Optional.empty();
        };
    }

    /** Evaluates integer words and boolean keywords separately so their rendered forms retain their meaning. */
    private Optional<ExpressionNode> evaluateBinaryExpression(BinaryExpressionNode binary) {
        OptionalInt leftValue = integerConstantValue(binary.left());
        OptionalInt rightValue = integerConstantValue(binary.right());
        if (leftValue.isPresent() && rightValue.isPresent()) {
            return evaluate(binary, leftValue.getAsInt(), rightValue.getAsInt());
        }
        Optional<Boolean> leftBooleanValue = booleanValue(binary.left());
        Optional<Boolean> rightBooleanValue = booleanValue(binary.right());
        if (leftBooleanValue.isPresent() && rightBooleanValue.isPresent()) {
            return evaluateBooleanOperands(
                    binary.operator().operator(), leftBooleanValue.orElseThrow(), rightBooleanValue.orElseThrow());
        }
        return Optional.empty();
    }

    /** Reads literal and unary literal expressions as signed 16-bit values without evaluating other subtrees. */
    private OptionalInt integerConstantValue(ExpressionNode expression) {
        if (expression instanceof IntegerLiteralNode literal) {
            return OptionalInt.of(literal.literalValue());
        }
        if (expression instanceof UnaryExpressionNode unary && unary.operand() instanceof IntegerLiteralNode literal) {
            return switch (unary.operator().operator()) {
                case NEGATE -> OptionalInt.of((short) -literal.literalValue());
                case NOT -> OptionalInt.of((short) ~literal.literalValue());
                default -> OptionalInt.empty();
            };
        }
        return OptionalInt.empty();
    }

    /** Excludes null and this because they are references rather than boolean values. */
    private Optional<Boolean> booleanValue(ExpressionNode expression) {
        if (!(expression instanceof KeywordConstantNode keyword)) {
            return Optional.empty();
        }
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

    /** Keeps division by zero unchanged and wraps arithmetic results to a signed 16-bit word. */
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

    /** Uses valid JACK literals and unary operators to represent every signed 16-bit result. */
    private Optional<ExpressionNode> integerResult(int value) {
        // Keep the low 16 bits so overflow matches the VM's word arithmetic.
        int signedWord = (short) value;
        if (signedWord >= 0) {
            return Optional.of(new IntegerLiteralNode(signedWord));
        }
        // 32768 is not a valid JACK literal. Inverting 32767 produces the 16-bit value.
        if (signedWord == -32768) {
            return Optional.of(new UnaryExpressionNode(new OperatorNode(Operator.NOT), new IntegerLiteralNode(32767)));
        }
        // Other negative values use a valid positive literal and JACK's unary minus.
        return Optional.of(
                new UnaryExpressionNode(new OperatorNode(Operator.NEGATE), new IntegerLiteralNode(-signedWord)));
    }

    /** Uses JACK keywords because boolean true has the VM value minus one. */
    private Optional<ExpressionNode> booleanResult(boolean value) {
        return Optional.of(new KeywordConstantNode(value ? KeywordConstant.TRUE : KeywordConstant.FALSE));
    }
}
