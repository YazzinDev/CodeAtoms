package dev.yazzin.backend.support.compiler;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.*;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import java.util.List;

/** Builds valid VM test inputs by calling the independent JACK and VM stages. */
public final class CompilerTestFactory {
    // These source-to-VM fixtures use project modules without bundled OS.
    // Reusing stateless stages also tests that concurrent fixture compilations remain independent.
    private static final JackCompilerService JACK = new JackCompilerService(
            new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder()));
    private static final VmCompilerService VM = new VmCompilerService(
            new VmCompiler(),
            new VmTextRenderingService(),
            new VmProgramPreparationService(
                    new VmProgramAssemblyService(List.of()),
                    new VmLibrarySelectionService(),
                    new VmTextRenderingService(),
                    new VmBootstrapService(new VmTextRenderingService())));

    /** Prevents fixture helpers from being used as a production compiler instance. */
    private CompilerTestFactory() {}

    /** Exposes source analysis for tests that intentionally supply invalid JACK. */
    public static JackCompilerService jackCompiler() {
        return JACK;
    }

    /** Compiles a valid fixture without collecting a trace. */
    public static AstAndVmTestProgram compileVm(List<SourceDocument> sources) {
        return compileVm(sources, CompilationObserver.NONE);
    }

    /** Requires valid source and passes the same observer through both independent stages. */
    public static AstAndVmTestProgram compileVm(List<SourceDocument> sources, CompilationObserver observer) {
        JackAstCompilationResult result = JACK.compile(sources, observer);
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        JackAstCompilationResult.Success ast = (JackAstCompilationResult.Success) result;
        List<String> projectNames = ast.classes().stream().map(ClassNode::name).toList();
        List<RenderedVmModule> modules = VM.compile(ast.classes(), observer).modules().stream()
                .filter(module -> projectNames.contains(module.module().moduleName()))
                .toList();
        return new AstAndVmTestProgram(ast.classes(), modules);
    }
}
