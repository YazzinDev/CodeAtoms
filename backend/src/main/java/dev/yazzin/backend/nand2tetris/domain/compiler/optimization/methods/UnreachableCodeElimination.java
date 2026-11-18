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
        if (!(node instanceof StatementNode statement)) {
            return Optional.empty();
        }
        Optional<List<StatementNode>> replacementStatements = determineStatementReplacement(statement);
        if (replacementStatements.isEmpty()) {
            return Optional.empty();
        }
        return astRewriter.rewrite(
                path,
                OptimizationRule.UNREACHABLE_CODE_ELIMINATION,
                "Remove unreachable control flow for a constant condition.",
                new StatementReplacement(statement, replacementStatements.orElseThrow()));
    }

    /** Retains the executed branch or removes a loop only when its condition is always zero. */
    private Optional<List<StatementNode>> determineStatementReplacement(StatementNode statement) {
        if (statement instanceof IfStatementNode conditional) {
            return selectReachableStatementsFromIf(conditional);
        }
        if (statement instanceof WhileStatementNode loop) {
            return determineWhileReplacement(loop);
        }
        return Optional.empty();
    }

    /** Removes a loop only when its condition is always zero. */
    private Optional<List<StatementNode>> determineWhileReplacement(WhileStatementNode loop) {
        OptionalInt conditionValue = constantConditionValue(loop.condition());
        if (conditionValue.isPresent() && conditionValue.getAsInt() == 0) {
            return Optional.of(List.of());
        }
        return Optional.empty();
    }

    /** Selects the branch using the VM rule that zero is false and any other word is true. */
    private Optional<List<StatementNode>> selectReachableStatementsFromIf(IfStatementNode conditional) {
        OptionalInt conditionValue = constantConditionValue(conditional.condition());
        if (conditionValue.isEmpty()) {
            return Optional.empty();
        }
        if (conditionValue.getAsInt() != 0) {
            return Optional.of(conditional.thenBlock().statements());
        }
        return Optional.of(
                conditional.elseBlock().map(StatementBlockNode::statements).orElse(List.of()));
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
