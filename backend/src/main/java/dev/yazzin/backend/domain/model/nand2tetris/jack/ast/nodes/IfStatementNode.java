package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import java.util.Optional;
import lombok.NonNull;

/** Retains both branches without imposing a return on each nested block. */
public record IfStatementNode(
        @NonNull ExpressionNode condition,
        @NonNull StatementBlockNode thenBlock,
        @NonNull Optional<StatementBlockNode> elseBlock)
        implements StatementNode {}
