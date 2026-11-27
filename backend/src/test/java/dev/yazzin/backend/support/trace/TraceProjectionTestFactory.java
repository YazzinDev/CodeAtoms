package dev.yazzin.backend.support.trace;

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
import dev.yazzin.backend.nand2tetris.infrastructure.os.OsVmModuleLoader;

/** Creates a CompilationService with real compiler and trace services for tests, without starting Spring. */
public final class TraceProjectionTestFactory {
    private TraceProjectionTestFactory() {}

    /** Returns the configured compilation service. Each compile call creates its own trace observer. */
    public static CompilationService service() {
        JackCompiler jackCompiler =
                new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());
        JackCompilerService jackCompilerService = new JackCompilerService(jackCompiler);
        CompilationTraceAssemblyService compilationTraceAssemblyService = assemblyService();
        VmProgramPreparationService vmProgramPreparationService = new VmProgramPreparationService(
                new VmProgramAssemblyService(new OsVmModuleLoader().loadModules()),
                new VmLibrarySelectionService(),
                new VmTextRenderingService(),
                new VmBootstrapService(new VmTextRenderingService()));
        HackCompilerService hackCompilerService =
                new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
        BinaryCompilerService binaryCompilerService =
                new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());
        return new CompilationService(
                jackCompilerService,
                new VmCompilerService(new VmCompiler(), new VmTextRenderingService(), vmProgramPreparationService),
                new AstOptimizationService(),
                new JackTextRenderingService(),
                hackCompilerService,
                binaryCompilerService,
                compilationTraceAssemblyService);
    }

    /** Uses real projections so assembly tests observe representation data instead of collaborator calls. */
    public static CompilationTraceAssemblyService assemblyService() {
        return new CompilationTraceAssemblyService(
                new JackRepresentationProjectionService(), new AstRepresentationProjectionService(),
                new OptimizedJackRepresentationProjectionService(), new VmRepresentationProjectionService(),
                new HackRepresentationProjectionService(), new BinaryRepresentationProjectionService());
    }
}
