package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineSymbol;
import java.util.List;
import lombok.NonNull;

/** A subroutine with its signature, explicit parameters, local declarations and executable body. */
public record SubroutineNode(
        @NonNull SubroutineSymbol subroutineSymbol,
        @NonNull List<VariableDeclarationNode> parameters,
        @NonNull List<VariableDeclarationNode> localDeclarations,
        @NonNull StatementBlockNode body)
        implements AstNode {
    /** Keeps declaration order stable for parameter and local addressing. */
    public SubroutineNode {
        parameters = List.copyOf(parameters);
        localDeclarations = List.copyOf(localDeclarations);
    }
}
