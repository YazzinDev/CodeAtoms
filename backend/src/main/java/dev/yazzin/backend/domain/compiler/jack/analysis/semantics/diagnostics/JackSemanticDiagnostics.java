package dev.yazzin.backend.domain.compiler.jack.analysis.semantics.diagnostics;

import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.DiagnosticCode;
import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.SourceDiagnosticContext;
import dev.yazzin.backend.domain.model.shared.source.SourceDocument;
import dev.yazzin.backend.domain.model.shared.source.SourceSpan;
import java.util.ArrayList;
import java.util.List;
import org.antlr.v4.runtime.ParserRuleContext;
import org.antlr.v4.runtime.Token;

/** Keeps semantic diagnostic positions in the parse-tree stage, outside the AST. */
public final class JackSemanticDiagnostics {
    private final SourceDiagnosticContext source;
    private final List<CompilationDiagnostic> diagnostics = new ArrayList<>();

    /** Reuses one position index for every diagnostic in this document. */
    public JackSemanticDiagnostics(SourceDocument document) {
        source = new SourceDiagnosticContext(document);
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
        int endOffset = last.getStopIndex();
        diagnostics.add(source.error(code, message, new SourceSpan(startOffset, endOffset)));
    }

    /** Publishes accumulated errors without exposing mutable per-document state. */
    public List<CompilationDiagnostic> diagnostics() {
        return List.copyOf(diagnostics);
    }
}
