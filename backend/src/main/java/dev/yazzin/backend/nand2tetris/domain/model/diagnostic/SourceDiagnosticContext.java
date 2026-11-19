package dev.yazzin.backend.nand2tetris.domain.model.diagnostic;

import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.Optional;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Binds semantic error locations to one unchanged document and its cached line index. */
@RequiredArgsConstructor
public final class SourceDiagnosticContext {
    @NonNull
    private final SourceDocument source;

    @NonNull
    private final SourceOffsetIndex sourceOffsets;

    /**
     * Produces document-local inclusive ranges and one-based coordinates from the same occurrence.
     */
    public JackCompilationDiagnostic errorFromCodePoints(
            DiagnosticCode code, String message, int startOffset, int endOffsetExclusive) {
        SourceSpan span = sourceOffsets
                .spanFromCodePoints(startOffset, endOffsetExclusive)
                .orElseThrow();
        SourcePosition position = sourceOffsets.position(span.startOffset());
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
