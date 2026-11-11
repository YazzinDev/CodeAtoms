package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax;

import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationPhase;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.antlr.v4.runtime.BaseErrorListener;
import org.antlr.v4.runtime.LexerNoViableAltException;
import org.antlr.v4.runtime.RecognitionException;
import org.antlr.v4.runtime.Recognizer;
import org.antlr.v4.runtime.Token;

/** Converts ANTLR errors directly into domain diagnostics so recovery cannot hide invalid input. */
@RequiredArgsConstructor
final class JackSyntaxErrorListener extends BaseErrorListener {
    private final String sourceFileName;
    private final SourceOffsetIndex offsets;
    private final List<JackCompilationDiagnostic> diagnostics;

    /**
     * Distinguishes token errors from character errors so each diagnostic selects the right range.
     */
    @Override
    public void syntaxError(
            Recognizer<?, ?> recognizer,
            Object offendingSymbol,
            int line,
            int charPositionInLine,
            String message,
            RecognitionException exception) {
        if (offendingSymbol instanceof Token token) {
            // EOF already has stopIndex + 1 == startIndex, giving an empty highlight range.
            addDiagnostic(
                    DiagnosticCode.SYNTAX_ERROR,
                    CompilationPhase.PARSING,
                    message,
                    token.getStartIndex(),
                    token.getStopIndex() + 1);
        } else if (exception instanceof LexerNoViableAltException lexicalError) {
            int start = lexicalError.getStartIndex();
            addDiagnostic(DiagnosticCode.LEXICAL_ERROR, CompilationPhase.LEXING, message, start, start + 1);
        }
    }

    /** Uses the same source offset for the highlight and line/column so both identify the error. */
    private void addDiagnostic(
            DiagnosticCode code, CompilationPhase phase, String message, int start, int endExclusive) {
        SourcePosition position = offsets.positionFromCodePoints(start);
        diagnostics.add(new JackCompilationDiagnostic(
                code,
                phase,
                message,
                sourceFileName,
                offsets.spanFromCodePoints(start, endExclusive),
                position.line(),
                position.column()));
    }
}
