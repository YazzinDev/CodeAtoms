package dev.yazzin.backend.nand2tetris.domain.model.diagnostic;

import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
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
    public JackCompilationDiagnostic errorFromCodePoints(
            DiagnosticCode code, String message, int startOffset, int endOffsetExclusive) {
        SourceSpan span =
                offsets.spanFromCodePoints(startOffset, endOffsetExclusive).orElseThrow();
        SourcePosition position = offsets.position(span.startOffset());
        return new JackCompilationDiagnostic(
                code,
                CompilationPhase.SEMANTIC_ANALYSIS,
                message,
                source.sourceFileName(),
                Optional.of(span),
                position.line(),
                position.column());
    }
}
