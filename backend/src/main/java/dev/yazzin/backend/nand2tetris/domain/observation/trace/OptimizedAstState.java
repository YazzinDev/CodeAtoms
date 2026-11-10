package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import java.util.List;

/** Groups the AST fragments belonging to one optimized class snapshot for trace projection. */
public record OptimizedAstState(ClassNode classNode, List<AstFragment> fragments) {
    /** Keeps a snapshot independent of later observer changes. */
    public OptimizedAstState {
        fragments = List.copyOf(fragments);
    }
}
