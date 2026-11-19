package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackLexer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParser;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import java.util.ArrayList;
import java.util.List;
import lombok.NonNull;
import org.antlr.v4.runtime.CharStreams;
import org.antlr.v4.runtime.CommonTokenStream;

/** Parses documents separately without constructing AST nodes or checking semantics. */
public final class JackSourceParser {
    /** Parses every document so syntax errors are collected in request order before semantics. */
    public JackSyntaxResult parseAll(List<SourceDocument> sources) {
        List<ParsedJackSource> parsedSources = sources.stream().map(this::parse).toList();
        List<JackCompilationDiagnostic> diagnostics = parsedSources.stream()
                .flatMap(parsedSource -> parsedSource.diagnostics().stream())
                .toList();
        return new JackSyntaxResult(parsedSources, diagnostics);
    }

    /** Collects recognizer errors so ANTLR recovery cannot make an invalid source look successful. */
    public ParsedJackSource parse(@NonNull SourceDocument source) {
        SourceOffsetIndex sourceOffsets = new SourceOffsetIndex(source.sourceCode());
        List<JackCompilationDiagnostic> diagnostics = new ArrayList<>();

        JackSyntaxErrorListener listener =
                new JackSyntaxErrorListener(source.sourceFileName(), sourceOffsets, diagnostics);
        CommonTokenStream tokens = createTokenStream(source, listener);
        JackParser.CompilationUnitContext tree = parseCompilationUnit(tokens, listener);
        return new ParsedJackSource(source, sourceOffsets, tree, diagnostics);
    }

    /** Lets the parser request tokens as needed while preserving lexer errors in the same result. */
    private CommonTokenStream createTokenStream(SourceDocument source, JackSyntaxErrorListener listener) {
        JackLexer lexer = new JackLexer(CharStreams.fromString(source.sourceCode(), source.sourceFileName()));
        lexer.removeErrorListeners();
        lexer.addErrorListener(listener);
        return new CommonTokenStream(lexer);
    }

    /** Parses through EOF so trailing source cannot be silently ignored. */
    private JackParser.CompilationUnitContext parseCompilationUnit(
            CommonTokenStream tokens, JackSyntaxErrorListener listener) {
        JackParser parser = new JackParser(tokens);
        parser.removeErrorListeners();
        parser.addErrorListener(listener);
        return parser.compilationUnit();
    }
}
