package dev.yazzin.backend.domain.model.compiler.ast.nodes;

/** Compiler structure independent of parser contexts, source locations and trace data. */
public sealed interface AstNode
        permits ClassNode,
                SubroutineNode,
                VariableDeclarationNode,
                StatementBlockNode,
                StatementNode,
                ExpressionNode,
                AssignmentTargetNode,
                OperatorNode {}
