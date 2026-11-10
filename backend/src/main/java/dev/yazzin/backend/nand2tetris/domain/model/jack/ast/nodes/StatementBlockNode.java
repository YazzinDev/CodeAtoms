package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import java.util.List;
import lombok.NonNull;

/** An ordered subroutine, branch or loop body independent of source punctuation. */
public record StatementBlockNode(@NonNull List<StatementNode> statements) implements AstNode {
    /** Freezes collections and rejects missing names before later compiler phases use them. */
    public StatementBlockNode {
        statements = List.copyOf(statements);
    }
}
