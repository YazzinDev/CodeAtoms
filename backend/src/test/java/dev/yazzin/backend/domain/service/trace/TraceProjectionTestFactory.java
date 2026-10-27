package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.application.service.CompilationService;
import dev.yazzin.backend.domain.compiler.binary.BinaryCompiler;
import dev.yazzin.backend.domain.compiler.hack.HackCompiler;
import dev.yazzin.backend.domain.compiler.jack.JackCompiler;
import dev.yazzin.backend.domain.compiler.jack.analysis.ast.JackAstBuilder;
import dev.yazzin.backend.domain.compiler.jack.analysis.semantics.JackSemanticAnalyzer;
import dev.yazzin.backend.domain.compiler.jack.analysis.syntax.JackSourceParser;
import dev.yazzin.backend.domain.compiler.vm.VmCompiler;
import dev.yazzin.backend.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.domain.service.binary.BinaryTextRenderingService;
import dev.yazzin.backend.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.domain.service.hack.HackTextRenderingService;
import dev.yazzin.backend.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.domain.service.vm.VmBootstrapService;
import dev.yazzin.backend.domain.service.vm.VmCompilerService;
import dev.yazzin.backend.domain.service.vm.VmLibrarySelectionService;
import dev.yazzin.backend.domain.service.vm.VmProgramAssemblyService;
import dev.yazzin.backend.domain.service.vm.VmProgramPreparationService;
import dev.yazzin.backend.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.infrastructure.os.OsVmModuleLoader;

/** Builds the real trace pipeline without Spring or mocked compiler phases. */
final class TraceProjectionTestFactory {
    private TraceProjectionTestFactory() {}

    /** Each request still creates its own observer through the shared stateless use case. */
    static CompilationService service() {
        JackCompiler astCompiler =
                new JackCompiler(new JackSourceParser(), new JackSemanticAnalyzer(), new JackAstBuilder());
        JackCompilerService compiler = new JackCompilerService(astCompiler);
        CompilationTraceAssemblyService assembly = new CompilationTraceAssemblyService(
                new JackRepresentationProjectionService(),
                new AstRepresentationProjectionService(),
                new VmRepresentationProjectionService(),
                new HackRepresentationProjectionService(),
                new BinaryRepresentationProjectionService());
        VmProgramPreparationService preparation = new VmProgramPreparationService(
                new VmProgramAssemblyService(new OsVmModuleLoader().loadModules()),
                new VmLibrarySelectionService(new VmTextRenderingService()),
                new VmTextRenderingService(),
                new VmBootstrapService(new VmTextRenderingService()));
        HackCompilerService hack = new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
        BinaryCompilerService binary =
                new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());
        return new CompilationService(
                compiler,
                new VmCompilerService(new VmCompiler(), new VmTextRenderingService(), preparation),
                new ClasspathVmHackMappingSource(),
                hack,
                binary,
                assembly,
                new CompilationTraceValidationService());
    }
}
