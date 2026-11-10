package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import lombok.NonNull;

/** Keeps the write target and the unevaluated assigned expression as separate children. */
public record LetStatementNode(
        @NonNull AssignmentTargetNode target, @NonNull ExpressionNode assignedExpression) implements StatementNode {}
