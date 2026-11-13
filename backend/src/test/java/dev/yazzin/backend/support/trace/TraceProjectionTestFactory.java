package dev.yazzin.backend.support.trace;

import dev.yazzin.backend.nand2tetris.application.port.VmHackMappingSource;
import dev.yazzin.backend.nand2tetris.application.service.CompilationService;
import dev.yazzin.backend.nand2tetris.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.hack.HackCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.trace.*;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmBootstrapService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmLibrarySelectionService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmProgramAssemblyService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmProgramPreparationService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.nand2tetris.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;

/** Creates a CompilationService with real compiler and trace services for tests, without starting Spring. */
public final class TraceProjectionTestFactory {
    private TraceProjectionTestFactory() {}

    /** Returns the configured compilation service. Each compile call creates its own trace observer. */
    public static CompilationService service() {
        return service(new ClasspathVmHackMappingSource());
    }

    /** Builds a real compilation pipeline with the supplied mapping source. */
    public static CompilationService service(VmHackMappingSource vmHackMappingSource) {
        JackCompiler astCompiler =
                new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());
        JackCompilerService compiler = new JackCompilerService(astCompiler);
        CompilationTraceAssemblyService assembly = assemblyService();
        VmProgramPreparationService preparation = new VmProgramPreparationService(
                new VmProgramAssemblyService(new OsVmModuleLoader().loadModules()),
                new VmLibrarySelectionService(),
                new VmTextRenderingService(),
                new VmBootstrapService(new VmTextRenderingService()));
        HackCompilerService hack = new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
        BinaryCompilerService binary =
                new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());
        return new CompilationService(
                compiler,
                new VmCompilerService(new VmCompiler(), new VmTextRenderingService(), preparation),
                new AstOptimizationService(),
                new JackTextRenderingService(),
                vmHackMappingSource,
                hack,
                binary,
                assembly,
                new CompilationTraceValidationService());
    }

    /** Uses real projections so assembly tests observe representation data instead of collaborator calls. */
    public static CompilationTraceAssemblyService assemblyService() {
        return new CompilationTraceAssemblyService(
                new JackRepresentationProjectionService(), new AstRepresentationProjectionService(),
                new OptimizedJackRepresentationProjectionService(), new VmRepresentationProjectionService(),
                new HackRepresentationProjectionService(), new BinaryRepresentationProjectionService());
    }
}
