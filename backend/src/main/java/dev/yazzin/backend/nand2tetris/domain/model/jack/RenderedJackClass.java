package dev.yazzin.backend.nand2tetris.domain.model.jack;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import java.util.List;
import lombok.NonNull;

/** Holds one class AST, its generated JACK text and the rendered nodes' ranges and parents for trace collection. */
public record RenderedJackClass(
        @NonNull ClassNode renderedClassNode,
        @NonNull String text,
        @NonNull List<AstNodeTextSpan> nodeSpans) {
    /** Copies the range list so later changes to the caller's list cannot change this result. */
    public RenderedJackClass {
        nodeSpans = List.copyOf(nodeSpans);
    }
}
