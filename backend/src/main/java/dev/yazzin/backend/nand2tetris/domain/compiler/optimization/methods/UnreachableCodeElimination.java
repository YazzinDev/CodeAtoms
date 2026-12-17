package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper.AstRewriter;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.KeywordConstant;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite.StatementReplacement;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;

/** Removes unreachable conditional branches and loops from checked class ASTs. */
public final class UnreachableCodeElimination {
    private final AstRewriter astRewriter = new AstRewriter();

    /** Finds one unreachable statement so every change receives its own history step. */
    public Optional<AstOptimizationStep> eliminateFirst(ClassNode classNodeToOptimize) {
        return findUnreachableStatement(classNodeToOptimize, new ArrayList<>());
    }

    /** Keeps the class-to-statement path while searching in the AST's existing order. */
    private Optional<AstOptimizationStep> findUnreachableStatement(AstNode node, List<AstNode> path) {
        path.add(node);
        Optional<AstOptimizationStep> statementStep = tryEliminateUnreachableStatement(node, path);
        if (statementStep.isPresent()) {
            return statementStep;
        }
        for (AstNode child : node.children()) {
            Optional<AstOptimizationStep> childStep = findUnreachableStatement(child, path);
            if (childStep.isPresent()) {
                return childStep;
            }
        }
        path.removeLast();
        return Optional.empty();
    }

    /** Rewrites only statements whose condition has a known value without evaluating program state. */
    private Optional<AstOptimizationStep> tryEliminateUnreachableStatement(AstNode node, List<AstNode> path) {
        if (node instanceof IfStatementNode conditional) {
            return simplifyConditional(conditional, path);
        }
        if (node instanceof WhileStatementNode loop) {
            return removeUnreachableLoop(loop, path);
        }
        return Optional.empty();
    }

    /** Removes a loop only when its condition is always zero. */
    private Optional<AstOptimizationStep> removeUnreachableLoop(WhileStatementNode loop, List<AstNode> path) {
        OptionalInt conditionValue = constantConditionValue(loop.condition());
        if (conditionValue.isEmpty() || conditionValue.getAsInt() != 0) {
            return Optional.empty();
        }

        return astRewriter.rewrite(
                path,
                OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
                "Remove the while loop because its condition is always false and its body never runs.",
                new StatementReplacement(loop, List.of()));
    }

    /** Selects the branch using the VM rule that zero is false and any other word is true. */
    private Optional<AstOptimizationStep> simplifyConditional(IfStatementNode conditional, List<AstNode> path) {
        OptionalInt conditionValue = constantConditionValue(conditional.condition());
        if (conditionValue.isEmpty()) {
            return Optional.empty();
        }

        // An empty branch still counts as a branch when explaining the choice.
        boolean alwaysTrue = conditionValue.getAsInt() != 0;
        List<StatementNode> statements = alwaysTrue
                ? conditional.thenBlock().statements()
                : conditional.elseBlock().map(StatementBlockNode::statements).orElse(List.of());
        String explanation =
                explainConditional(alwaysTrue, conditional.elseBlock().isPresent());
        return astRewriter.rewrite(
                path,
                OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
                explanation,
                new StatementReplacement(conditional, statements));
    }

    /** Names only branches that exist in the original statement. */
    private String explainConditional(boolean alwaysTrue, boolean hasElse) {
        if (hasElse) {
            return alwaysTrue
                    ? "The condition is always true. Keep the then branch and remove the unreachable else branch."
                    : "The condition is always false. Keep the else branch and remove the unreachable then branch.";
        }
        return alwaysTrue
                ? "Replace the if statement with its body because its condition is always true."
                : "Remove the if statement because its condition is always false.";
    }

    /** Reads only side-effect-free constants so removing a condition cannot discard a call or memory read. */
    private OptionalInt constantConditionValue(ExpressionNode expression) {
        if (expression instanceof IntegerLiteralNode literal) {
            return OptionalInt.of(literal.literalValue());
        }
        if (expression instanceof KeywordConstantNode keyword) {
            return booleanConditionValue(keyword.constant());
        }
        if (expression instanceof UnaryExpressionNode unary) {
            return unaryConditionValue(unary);
        }
        return OptionalInt.empty();
    }

    /** Leaves object references untouched and translates JACK booleans to their VM values. */
    private OptionalInt booleanConditionValue(KeywordConstant keyword) {
        return switch (keyword) {
            case TRUE -> OptionalInt.of(-1);
            case FALSE -> OptionalInt.of(0);
            default -> OptionalInt.empty();
        };
    }

    /** Evaluates pure unary conditions with 16-bit wraparound to match the generated VM operations. */
    private OptionalInt unaryConditionValue(UnaryExpressionNode unary) {
        OptionalInt operandValue = constantConditionValue(unary.operand());
        if (operandValue.isEmpty()) {
            return OptionalInt.empty();
        }
        int value = operandValue.getAsInt();
        return switch (unary.operator().operator()) {
            case NEGATE -> OptionalInt.of((short) -value);
            case NOT -> OptionalInt.of((short) ~value);
            default -> OptionalInt.empty();
        };
    }
}
