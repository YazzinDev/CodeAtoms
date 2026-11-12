package dev.yazzin.backend.pascal.domain.compiler;

import dev.yazzin.backend.pascal.domain.compiler.stups.compile.CodeGenerator;
import dev.yazzin.backend.pascal.domain.compiler.stups.compile.TypeChecker;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.model.PascalCompilationResult;
import dev.yazzin.backend.pascal.domain.observation.compiler.PascalCompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import org.antlr.v4.runtime.CharStreams;
import org.antlr.v4.runtime.CommonTokenStream;
import org.stringtemplate.v4.ST;

/** Runs the Stups compiler for one submitted Pascal source. */
public final class StupsPascalCompiler {
    /** Returns the real parse tree and Jasmin output or the reported source errors. */
    public PascalCompilationResult compile(
            SourceDocument sourceDocument, PascalCompilationObserver compilationObserver) {
        SourceOffsetIndex sourceOffsets = new SourceOffsetIndex(sourceDocument.sourceCode());
        PascalDiagnostics pascalDiagnostics = new PascalDiagnostics(sourceDocument, sourceOffsets);
        PascalParser.ProgramFileContext parseTree = parseSource(sourceDocument, pascalDiagnostics);
        if (!pascalDiagnostics.diagnostics().isEmpty()) {
            return new PascalCompilationResult.Failure(pascalDiagnostics.diagnostics());
        }

        TypeChecker typeChecker = checkTypes(parseTree, pascalDiagnostics);
        if (typeChecker.hasErrors()) {
            return new PascalCompilationResult.Failure(pascalDiagnostics.diagnostics());
        }

        compilationObserver.pascalParseTreeObserved(sourceDocument, parseTree);
        return generateJasmin(parseTree, typeChecker, compilationObserver);
    }

    /** Parses one source and reports lexer and parser errors through the same diagnostic collector. */
    private PascalParser.ProgramFileContext parseSource(
            SourceDocument sourceDocument, PascalDiagnostics pascalDiagnostics) {
        PascalLexer lexer = new PascalLexer(CharStreams.fromString(sourceDocument.sourceCode()));
        lexer.removeErrorListeners();
        lexer.addErrorListener(pascalDiagnostics);
        PascalParser parser = new PascalParser(new CommonTokenStream(lexer));
        parser.removeErrorListeners();
        parser.addErrorListener(pascalDiagnostics);
        return parser.programFile();
    }

    /** Checks the parsed source and keeps type information for code generation. */
    private TypeChecker checkTypes(PascalParser.ProgramFileContext parseTree, PascalDiagnostics pascalDiagnostics) {
        TypeChecker typeChecker = new TypeChecker(pascalDiagnostics::semanticError);
        typeChecker.visit(parseTree);
        return typeChecker;
    }

    /** Generates and renders Jasmin while recording the templates used by the source nodes. */
    private PascalCompilationResult.Success generateJasmin(
            PascalParser.ProgramFileContext parseTree,
            TypeChecker typeChecker,
            PascalCompilationObserver compilationObserver) {
        PascalJasminRenderer pascalJasminRenderer = new PascalJasminRenderer();
        CodeGenerator codeGeneratorVisitor = new CodeGenerator(
                typeChecker.getNodeTypes(),
                typeChecker.getGlobalScope(),
                parseTree.ID().getText(),
                pascalJasminRenderer::associateTemplate);
        ST programTemplate = codeGeneratorVisitor.visit(parseTree);
        String jasmin = pascalJasminRenderer.render(programTemplate, compilationObserver);
        return new PascalCompilationResult.Success(parseTree, jasmin);
    }
}
