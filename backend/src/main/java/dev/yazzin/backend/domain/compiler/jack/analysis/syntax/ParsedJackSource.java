package dev.yazzin.backend.domain.compiler.jack.analysis.syntax;

import dev.yazzin.backend.domain.compiler.jack.analysis.syntax.generated.JackParser;
import dev.yazzin.backend.domain.model.nand2tetris.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.shared.source.SourceDocument;
import java.util.List;

/** Retains source and syntax together until checking and AST construction finish. */
public record ParsedJackSource(
        SourceDocument source, JackParser.CompilationUnitContext tree, List<CompilationDiagnostic> diagnostics) {
    /** Freezes syntax diagnostics before later stages inspect the parsed document. */
    public ParsedJackSource {
        diagnostics = List.copyOf(diagnostics);
    }
}
