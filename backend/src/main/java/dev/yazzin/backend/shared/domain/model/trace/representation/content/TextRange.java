package dev.yazzin.backend.shared.domain.model.trace.representation.content;

/** Offsets count UTF-16 code units and include both boundary characters. */
public record TextRange(int startOffset, int endOffset) {
    public TextRange {
        if (startOffset < 0) {
            throw new IllegalArgumentException("startOffset must not be negative");
        }
        if (endOffset < startOffset) {
            throw new IllegalArgumentException("endOffset must not precede startOffset");
        }
    }
}
