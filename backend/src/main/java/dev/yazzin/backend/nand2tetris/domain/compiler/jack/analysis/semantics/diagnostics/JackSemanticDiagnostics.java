package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.diagnostics;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.ParsedJackSource;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.SourceDiagnosticContext;
import java.util.ArrayList;
import java.util.List;
import org.antlr.v4.runtime.ParserRuleContext;
import org.antlr.v4.runtime.Token;

/** Keeps semantic diagnostic positions in the parse-tree stage, outside the AST. */
public final class JackSemanticDiagnostics {
    private final SourceDiagnosticContext source;
    private final List<JackCompilationDiagnostic> diagnostics = new ArrayList<>();

    /** Reuses one position index for every diagnostic in this document. */
    public JackSemanticDiagnostics(ParsedJackSource parsedSource) {
        source = new SourceDiagnosticContext(parsedSource.source(), parsedSource.sourceOffsets());
    }

    /** Selects the complete construct when the error concerns its form or value. */
    public void reportContext(DiagnosticCode code, String message, ParserRuleContext context) {
        report(code, message, context.getStart(), context.getStop());
    }

    /** Selects only the identifier when reporting a declaration or name-resolution error. */
    public void reportToken(DiagnosticCode code, String message, Token token) {
        report(code, message, token, token);
    }

    /** Converts ANTLR positions before diagnostics leave the semantic analysis phase. */
    private void report(DiagnosticCode code, String message, Token first, Token last) {
        int startOffset = first.getStartIndex();
        int endOffsetExclusive = last.getStopIndex() + 1;
        diagnostics.add(source.errorFromCodePoints(code, message, startOffset, endOffsetExclusive));
    }

    /** Publishes accumulated errors without exposing mutable per-document state. */
    public List<JackCompilationDiagnostic> diagnostics() {
        return List.copyOf(diagnostics);
    }
}
