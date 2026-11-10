package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineSymbol;
import java.util.List;
import java.util.Optional;
import lombok.NonNull;

/** Keeps the call target, optional instance receiver and explicit arguments separate. */
public record SubroutineCallNode(
        @NonNull SubroutineSymbol targetSubroutine,
        @NonNull Optional<ExpressionNode> receiver,
        @NonNull List<ExpressionNode> arguments)
        implements ExpressionNode {
    /** Freezes arguments in source evaluation order. */
    public SubroutineCallNode {
        arguments = List.copyOf(arguments);
    }
}
