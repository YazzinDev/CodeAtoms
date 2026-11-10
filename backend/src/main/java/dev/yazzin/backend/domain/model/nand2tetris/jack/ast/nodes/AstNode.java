package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import java.util.ArrayList;
import java.util.List;

/** Compiler structure independent of parser contexts, source locations and trace data. */
public sealed interface AstNode
        permits ClassNode,
                SubroutineNode,
                VariableDeclarationNode,
                StatementBlockNode,
                StatementNode,
                ExpressionNode,
                AssignmentTargetNode,
                OperatorNode {
    /** Returns the node's direct children. A reference to a declared variable or subroutine is not a child. */
    default List<? extends AstNode> children() {
        return switch (this) {
            case ClassNode root -> {
                List<AstNode> children = new ArrayList<>(root.classDeclarations());
                children.addAll(root.subroutines());
                yield children;
            }
            case SubroutineNode subroutine -> {
                List<AstNode> children = new ArrayList<>(subroutine.parameters());
                children.addAll(subroutine.localDeclarations());
                children.add(subroutine.body());
                yield children;
            }
            case StatementBlockNode block -> block.statements();
            case LetStatementNode assignment -> List.of(assignment.target(), assignment.assignedExpression());
            case IfStatementNode conditional -> {
                List<AstNode> children = new ArrayList<>(List.of(conditional.condition(), conditional.thenBlock()));
                conditional.elseBlock().ifPresent(children::add);
                yield children;
            }
            case WhileStatementNode loop -> List.of(loop.condition(), loop.body());
            case DoStatementNode discarded -> List.of(discarded.call());
            case ReturnStatementNode returned ->
                returned.returnExpression().stream().toList();
            case AssignmentTargetNode target -> target.arrayIndex().stream().toList();
            case BinaryExpressionNode binary -> List.of(binary.left(), binary.operator(), binary.right());
            case UnaryExpressionNode unary -> List.of(unary.operator(), unary.operand());
            case ArrayAccessNode array -> List.of(array.indexExpression());
            case SubroutineCallNode call -> {
                List<AstNode> children = new ArrayList<>();
                call.receiver().ifPresent(children::add);
                children.addAll(call.arguments());
                yield children;
            }
            case VariableDeclarationNode ignored -> List.of();
            case VariableReferenceNode ignored -> List.of();
            case OperatorNode ignored -> List.of();
            case IntegerLiteralNode ignored -> List.of();
            case StringLiteralNode ignored -> List.of();
            case KeywordConstantNode ignored -> List.of();
        };
    }
}
