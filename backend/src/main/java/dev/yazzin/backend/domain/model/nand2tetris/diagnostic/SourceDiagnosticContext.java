package dev.yazzin.backend.domain.model.nand2tetris.diagnostic;

import dev.yazzin.backend.domain.model.shared.source.SourceDocument;
import dev.yazzin.backend.domain.model.shared.source.SourceOffsetIndex;
import dev.yazzin.backend.domain.model.shared.source.SourcePosition;
import dev.yazzin.backend.domain.model.shared.source.SourceSpan;
import java.util.Optional;
import lombok.NonNull;

/** Binds semantic error locations to one unchanged document and its cached line index. */
public final class SourceDiagnosticContext {
    private final SourceDocument source;
    private final SourceOffsetIndex offsets;

    /** Indexes the document once so multiple errors do not repeatedly scan its text. */
    public SourceDiagnosticContext(@NonNull SourceDocument source) {
        this.source = source;
        this.offsets = new SourceOffsetIndex(source.sourceCode());
    }

    /**
     * Produces document-local inclusive ranges and one-based coordinates from the same occurrence.
     */
    public CompilationDiagnostic error(DiagnosticCode code, String message, SourceSpan span) {
        SourcePosition position = offsets.position(span.startOffset());
        return new CompilationDiagnostic(
                code,
                CompilationPhase.SEMANTIC_ANALYSIS,
                message,
                source.sourceFileName(),
                Optional.of(span),
                position.line(),
                position.column());
    }
}
