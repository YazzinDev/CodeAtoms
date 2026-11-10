package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import java.util.Optional;
import lombok.NonNull;

/** An absent expression denotes a bare return. A present expression is not an evaluated result. */
public record ReturnStatementNode(@NonNull Optional<ExpressionNode> returnExpression) implements StatementNode {}
