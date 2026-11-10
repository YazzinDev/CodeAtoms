package dev.yazzin.backend.nand2tetris.domain.model.jack;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.Optional;
import lombok.NonNull;

/**
 * Links a rendered AST node to its text range and parent so trace collection can locate and connect fragments.
 * Offsets count UTF-16 code units, as Java String indexes do, and include the final character.
 * Match nodes by object identity because two separate nodes can contain the same value.
 * The class root has no parent.
 */
public record AstNodeTextSpan(
        @NonNull AstNode node,
        @NonNull SourceSpan span,
        @NonNull Optional<AstNode> parentNode) {}
