package dev.yazzin.backend.nand2tetris.domain.compiler.jack;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticResult;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSyntaxResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Checks Jack source and builds the AST only when syntax and semantics are valid. */
@RequiredArgsConstructor
public final class JackCompiler {
    @NonNull
    private final JackSourceParser jackSourceParser;

    @NonNull
    private final JackSemanticAnalyzer jackSemanticAnalyzer;

    @NonNull
    private final JackAstBuilder jackAstBuilder;

    /** Checks syntax and semantics, then passes the observer to AST construction. */
    public JackAstCompilationResult compile(
            @NonNull List<SourceDocument> sources, @NonNull CompilationObserver observer) {
        JackSyntaxResult syntax = jackSourceParser.parseAll(sources);
        if (!syntax.diagnostics().isEmpty()) {
            return new JackAstCompilationResult.Failure(syntax.diagnostics());
        }
        JackSemanticResult semantics = jackSemanticAnalyzer.analyze(syntax.parsedSources());
        if (!semantics.diagnostics().isEmpty()) {
            return new JackAstCompilationResult.Failure(semantics.diagnostics());
        }
        List<ClassNode> classes = jackAstBuilder.build(syntax.parsedSources(), semantics.symbolTable(), observer);
        return new JackAstCompilationResult.Success(classes);
    }
}
