package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParser;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import java.util.List;

/** Retains source and syntax together until checking and AST construction finish. */
public record ParsedJackSource(
        SourceDocument source,
        SourceOffsetIndex sourceOffsets,
        JackParser.CompilationUnitContext tree,
        List<JackCompilationDiagnostic> diagnostics) {
    /** Freezes syntax diagnostics before later stages inspect the parsed document. */
    public ParsedJackSource {
        diagnostics = List.copyOf(diagnostics);
    }
}
