package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.StatementNode;
import java.util.Optional;

/** Identifies a distinct program point. */
public final class ControlFlowPoint {
    private final ControlFlowPointKind kind;
    private final StatementNode statement;

    ControlFlowPoint(ControlFlowPointKind kind, StatementNode statement) {
        this.kind = kind;
        this.statement = statement;
    }

    /** Returns the point's role. */
    public ControlFlowPointKind kind() {
        return kind;
    }

    /** Returns the associated AST statement. */
    public Optional<StatementNode> statement() {
        return Optional.ofNullable(statement);
    }
}
