package dev.yazzin.backend.domain.model.compiler.source;

/**
 * A source location for reporting diagnostics as a line and column instead of an absolute offset.
 * Keeping this value in the source model lets callers use it independently of the indexing service.
 *
 * @param line one-based line in the original source
 * @param column one-based UTF-16 column, not the visual width of characters or tabs
 */
public record SourcePosition(int line, int column) {
    public SourcePosition {
        if (line < 1) {
            throw new IllegalArgumentException("line must be positive");
        }
        if (column < 1) {
            throw new IllegalArgumentException("column must be positive");
        }
    }
}
