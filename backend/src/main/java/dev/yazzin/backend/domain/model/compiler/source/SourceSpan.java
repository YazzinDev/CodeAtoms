package dev.yazzin.backend.domain.model.compiler.source;

/** Inclusive offsets into the original Java/JavaScript UTF-16 source string. */
public record SourceSpan(int startOffset, int endOffset) {
    public SourceSpan {
        if (startOffset < 0 || endOffset < startOffset) {
            throw new IllegalArgumentException("A source span must contain at least one character");
        }
    }
}
