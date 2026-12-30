package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import java.util.ArrayList;
import java.util.List;

/** Rebuilds one AST parent around changed children while retaining its symbols and all other child objects. */
final class AstParentRebuilder {
    /** Keeps parent reconstruction available only through stateless operations. */
    private AstParentRebuilder() {}

    /** Reconstructs the selected parent with the child types required by the existing AST model. */
    static AstNode rebuild(AstNode parentNode, AstNode childToRemove, List<? extends AstNode> childrenToInsert) {
        return switch (parentNode) {
            case ClassNode originalClassNode ->
                new ClassNode(
                        originalClassNode.name(),
                        rebuildChildList(
                                originalClassNode.classDeclarations(),
                                VariableDeclarationNode.class,
                                childToRemove,
                                childrenToInsert),
                        rebuildChildList(
                                originalClassNode.subroutines(),
                                SubroutineNode.class,
                                childToRemove,
                                childrenToInsert));
            case SubroutineNode originalSubroutine ->
                rebuildSubroutine(originalSubroutine, childToRemove, childrenToInsert);
            case StatementBlockNode originalBlock ->
                new StatementBlockNode(rebuildChildList(
                        originalBlock.statements(), StatementNode.class, childToRemove, childrenToInsert));
            case LetStatementNode originalAssignment ->
                new LetStatementNode(
                        rebuildChild(
                                originalAssignment.target(),
                                AssignmentTargetNode.class,
                                childToRemove,
                                childrenToInsert),
                        rebuildChild(
                                originalAssignment.assignedExpression(),
                                ExpressionNode.class,
                                childToRemove,
                                childrenToInsert));
            case AssignmentTargetNode originalTarget ->
                new AssignmentTargetNode(
                        originalTarget.variableSymbol(),
                        originalTarget
                                .arrayIndex()
                                .map(index ->
                                        rebuildChild(index, ExpressionNode.class, childToRemove, childrenToInsert)));
            case IfStatementNode originalConditional ->
                new IfStatementNode(
                        rebuildChild(
                                originalConditional.condition(), ExpressionNode.class, childToRemove, childrenToInsert),
                        rebuildChild(
                                originalConditional.thenBlock(),
                                StatementBlockNode.class,
                                childToRemove,
                                childrenToInsert),
                        originalConditional
                                .elseBlock()
                                .map(originalBlock -> rebuildChild(
                                        originalBlock, StatementBlockNode.class, childToRemove, childrenToInsert)));
            case WhileStatementNode originalLoop ->
                new WhileStatementNode(
                        rebuildChild(originalLoop.condition(), ExpressionNode.class, childToRemove, childrenToInsert),
                        rebuildChild(originalLoop.body(), StatementBlockNode.class, childToRemove, childrenToInsert));
            case ReturnStatementNode originalReturn ->
                new ReturnStatementNode(originalReturn
                        .returnExpression()
                        .map(expression ->
                                rebuildChild(expression, ExpressionNode.class, childToRemove, childrenToInsert)));
            case DoStatementNode originalDoStatement ->
                new DoStatementNode(rebuildChild(
                        originalDoStatement.call(), SubroutineCallNode.class, childToRemove, childrenToInsert));
            case BinaryExpressionNode originalBinaryExpression ->
                new BinaryExpressionNode(
                        rebuildChild(
                                originalBinaryExpression.left(), ExpressionNode.class, childToRemove, childrenToInsert),
                        originalBinaryExpression.operator(),
                        rebuildChild(
                                originalBinaryExpression.right(),
                                ExpressionNode.class,
                                childToRemove,
                                childrenToInsert));
            case UnaryExpressionNode originalUnaryExpression ->
                new UnaryExpressionNode(
                        originalUnaryExpression.operator(),
                        rebuildChild(
                                originalUnaryExpression.operand(),
                                ExpressionNode.class,
                                childToRemove,
                                childrenToInsert));
            case ArrayAccessNode originalArrayAccess ->
                new ArrayAccessNode(
                        originalArrayAccess.variableSymbol(),
                        rebuildChild(
                                originalArrayAccess.indexExpression(),
                                ExpressionNode.class,
                                childToRemove,
                                childrenToInsert));
            case SubroutineCallNode originalCall ->
                new SubroutineCallNode(
                        originalCall.targetSubroutine(),
                        originalCall
                                .receiver()
                                .map(receiver ->
                                        rebuildChild(receiver, ExpressionNode.class, childToRemove, childrenToInsert)),
                        rebuildChildList(
                                originalCall.arguments(), ExpressionNode.class, childToRemove, childrenToInsert));
            case VariableDeclarationNode ignored -> throw leafReplacement();
            case VariableReferenceNode ignored -> throw leafReplacement();
            case OperatorNode ignored -> throw leafReplacement();
            case IntegerLiteralNode ignored -> throw leafReplacement();
            case StringLiteralNode ignored -> throw leafReplacement();
            case KeywordConstantNode ignored -> throw leafReplacement();
        };
    }

    /** Rebuilds a subroutine around its edited body or local declarations while keeping its signature. */
    private static SubroutineNode rebuildSubroutine(
            SubroutineNode originalSubroutine, AstNode childToRemove, List<? extends AstNode> childrenToInsert) {
        if (childToRemove instanceof VariableDeclarationNode) {
            return new SubroutineNode(
                    originalSubroutine.subroutineSymbol(),
                    originalSubroutine.parameters(),
                    rebuildChildList(
                            originalSubroutine.localDeclarations(),
                            VariableDeclarationNode.class,
                            childToRemove,
                            childrenToInsert),
                    originalSubroutine.body());
        }
        return new SubroutineNode(
                originalSubroutine.subroutineSymbol(),
                originalSubroutine.parameters(),
                originalSubroutine.localDeclarations(),
                rebuildChild(originalSubroutine.body(), StatementBlockNode.class, childToRemove, childrenToInsert));
    }

    /** Returns the existing child unless it is selected for replacement. Checks the replacement type for the new parent. */
    private static <T extends AstNode> T rebuildChild(
            T existingChild, Class<T> childType, AstNode childToRemove, List<? extends AstNode> childrenToInsert) {
        if (existingChild != childToRemove) {
            return existingChild;
        }
        if (childrenToInsert.size() != 1) {
            throw new IllegalArgumentException("a single AST child requires exactly one replacement");
        }
        return castReplacement(childrenToInsert.getFirst(), childType);
    }

    /** Splices replacement nodes in place and preserves the order of surrounding siblings. */
    private static <T extends AstNode> List<T> rebuildChildList(
            List<T> existingChildren,
            Class<T> childType,
            AstNode childToRemove,
            List<? extends AstNode> childrenToInsert) {
        List<T> rewrittenChildren = new ArrayList<>();
        for (T existingChild : existingChildren) {
            if (existingChild != childToRemove) {
                rewrittenChildren.add(existingChild);
                continue;
            }
            childrenToInsert.forEach(replacement -> rewrittenChildren.add(castReplacement(replacement, childType)));
        }
        return rewrittenChildren;
    }

    /** Reports invalid compiler rewrites before they can produce an unusable class snapshot. */
    private static <T extends AstNode> T castReplacement(AstNode replacementNode, Class<T> childType) {
        if (!childType.isInstance(replacementNode)) {
            throw new IllegalArgumentException("replacement must be a " + childType.getSimpleName());
        }
        return childType.cast(replacementNode);
    }

    /** AST leaves cannot act as parents during a rewrite. */
    private static IllegalArgumentException leafReplacement() {
        return new IllegalArgumentException("an AST leaf has no child to replace");
    }
}
