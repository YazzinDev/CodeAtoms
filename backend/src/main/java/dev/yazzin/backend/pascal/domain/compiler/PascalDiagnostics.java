package dev.yazzin.backend.pascal.domain.compiler;

import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticCategory;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.antlr.v4.runtime.BaseErrorListener;
import org.antlr.v4.runtime.LexerNoViableAltException;
import org.antlr.v4.runtime.RecognitionException;
import org.antlr.v4.runtime.Recognizer;
import org.antlr.v4.runtime.Token;

/** Collects Pascal lexer, parser and type errors for one submitted source. */
final class PascalDiagnostics extends BaseErrorListener {
    private final SourceDocument sourceDocument;
    private final SourceOffsetIndex sourceOffsets;
    private final List<CompilerDiagnostic> diagnostics = new ArrayList<>();

    /** Connects error positions to the submitted document and its source index. */
    PascalDiagnostics(SourceDocument sourceDocument, SourceOffsetIndex sourceOffsets) {
        this.sourceDocument = sourceDocument;
        this.sourceOffsets = sourceOffsets;
    }

    /** Records syntax errors using the offending token or invalid character. */
    @Override
    public void syntaxError(
            Recognizer<?, ?> recognizer,
            Object offendingSymbol,
            int line,
            int charPositionInLine,
            String message,
            RecognitionException exception) {
        if (offendingSymbol instanceof Token token) {
            addDiagnostic(
                    "SYNTAX_ERROR",
                    "PARSING",
                    DiagnosticCategory.SYNTAX,
                    message,
                    token.getStartIndex(),
                    token.getStopIndex() + 1);
        } else if (exception instanceof LexerNoViableAltException lexicalError) {
            int start = lexicalError.getStartIndex();
            addDiagnostic("LEXICAL_ERROR", "LEXING", DiagnosticCategory.SYNTAX, message, start, start + 1);
        }
    }

    /** Records the type checker's original message and token position. */
    void semanticError(Token token, String message) {
        addDiagnostic(
                "SEMANTIC_ERROR",
                "SEMANTIC_ANALYSIS",
                DiagnosticCategory.SEMANTIC,
                message,
                token.getStartIndex(),
                token.getStopIndex() + 1);
    }

    /** Returns diagnostics in the order reported during compilation. */
    List<CompilerDiagnostic> diagnostics() {
        return List.copyOf(diagnostics);
    }

    /** Reports locations in the UTF-16 coordinates used by the explorer. */
    private void addDiagnostic(
            String code, String phase, DiagnosticCategory category, String message, int start, int endExclusive) {
        SourcePosition position = sourceOffsets.positionFromCodePoints(start);
        Optional<SourceSpan> span = sourceOffsets.spanFromCodePoints(start, endExclusive);
        DiagnosticLocation location =
                new DiagnosticLocation(sourceDocument.sourceFileName(), span, Optional.of(position));
        diagnostics.add(new CompilerDiagnostic(code, category, Optional.of(phase), message, Optional.of(location)));
    }
}
