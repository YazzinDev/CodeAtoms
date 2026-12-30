package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import java.util.List;
import lombok.NonNull;

/** Groups class storage declarations and subroutines without source metadata. */
public record ClassNode(
        @NonNull String name,
        @NonNull List<VariableDeclarationNode> classDeclarations,
        @NonNull List<SubroutineNode> subroutines)
        implements AstNode {
    /** Freezes child collections while retaining shared declaration symbols. */
    public ClassNode {
        if (name.isBlank()) {
            throw new IllegalArgumentException("name must not be blank");
        }
        classDeclarations = List.copyOf(classDeclarations);
        subroutines = List.copyOf(subroutines);
    }
}
