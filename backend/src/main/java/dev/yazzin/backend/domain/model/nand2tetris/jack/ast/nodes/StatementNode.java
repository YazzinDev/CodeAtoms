package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

/** Statements describe execution independently of the parser grammar. */
public sealed interface StatementNode extends AstNode
        permits LetStatementNode, ReturnStatementNode, IfStatementNode, WhileStatementNode, DoStatementNode {}
