package dev.yazzin.backend.nand2tetris.application.mapper;

import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticCategory;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import java.util.Optional;

/** Converts JACK diagnostics into the common compilation result format. */
public final class JackDiagnosticMapper {
    private JackDiagnosticMapper() {}

    /** Preserves the error details and source location in the common diagnostic. */
    public static CompilerDiagnostic toCompilerDiagnostic(JackCompilationDiagnostic jackDiagnostic) {
        DiagnosticCategory category = switch (jackDiagnostic.phase()) {
            case LEXING, PARSING -> DiagnosticCategory.SYNTAX;
            case SEMANTIC_ANALYSIS -> DiagnosticCategory.SEMANTIC;
        };
        DiagnosticLocation location = new DiagnosticLocation(
                jackDiagnostic.sourceFileName(),
                jackDiagnostic.range(),
                Optional.of(new SourcePosition(jackDiagnostic.line(), jackDiagnostic.column())));
        return new CompilerDiagnostic(
                jackDiagnostic.code().name(),
                category,
                Optional.of(jackDiagnostic.phase().name()),
                jackDiagnostic.message(),
                Optional.of(location));
    }
}
