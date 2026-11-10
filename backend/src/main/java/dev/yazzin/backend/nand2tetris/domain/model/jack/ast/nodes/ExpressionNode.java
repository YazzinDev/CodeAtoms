package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

/** Expressions retain evaluation structure without parser rule wrappers. */
public sealed interface ExpressionNode extends AstNode
        permits BinaryExpressionNode,
                UnaryExpressionNode,
                IntegerLiteralNode,
                VariableReferenceNode,
                SubroutineCallNode,
                StringLiteralNode,
                KeywordConstantNode,
                ArrayAccessNode {}
