package dev.yazzin.backend.nand2tetris.config;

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
import dev.yazzin.backend.nand2tetris.domain.service.vm.*;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmCompilerService;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.nand2tetris.infrastructure.os.OsVmModuleLoader;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Creates and connects the Spring beans used to compile JACK files and build the compilation trace. */
@Configuration(proxyBeanMethods = false)
public class CompilerConfiguration {
    /** Creates the service that encodes Hack instructions as binary and renders the binary text. */
    @Bean
    BinaryCompilerService binaryCompilerService() {
        return new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());
    }

    /** Creates the service that translates VM instructions to Hack and renders the Hack text. */
    @Bean
    HackCompilerService hackCompilerService() {
        return new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
    }

    /** Creates the service that generates VM code from class ASTs and prepares OS and bootstrap code. */
    @Bean
    VmCompilerService vmCompilerService(
            VmTextRenderingService vmTextRenderingService, VmProgramPreparationService vmProgramPreparationService) {
        return new VmCompilerService(new VmCompiler(), vmTextRenderingService, vmProgramPreparationService);
    }

    /** Creates the loader for the default VM-to-Hack mapping file used by the compilation service. */
    @Bean
    VmHackMappingSource vmHackMappingSource() {
        return new ClasspathVmHackMappingSource();
    }

    /** Connects the services that prepare generated VM, required OS code and optional bootstrap code. */
    @Bean
    VmProgramPreparationService vmProgramPreparationService(
            VmProgramAssemblyService assembly,
            VmLibrarySelectionService selection,
            VmTextRenderingService renderer,
            VmBootstrapService vmBootstrapService) {
        return new VmProgramPreparationService(assembly, selection, renderer, vmBootstrapService);
    }

    /** Creates the service that generates and renders the VM code for program startup. */
    @Bean
    VmBootstrapService vmBootstrapService(VmTextRenderingService vmTextRenderingService) {
        return new VmBootstrapService(vmTextRenderingService);
    }

    /** Creates the service that selects the OS functions called by the program or by other required OS functions. */
    @Bean
    VmLibrarySelectionService vmLibrarySelectionService() {
        return new VmLibrarySelectionService();
    }

    /** Loads the bundled OS modules and passes them to the service that combines OS and submitted-class VM code. */
    @Bean
    VmProgramAssemblyService vmProgramAssemblyService() {
        OsVmModuleLoader loader = new OsVmModuleLoader();
        return new VmProgramAssemblyService(loader.loadModules());
    }

    /** Creates the service that builds Hack and OS/bootstrap VM representations for the trace. */
    @Bean
    HackRepresentationProjectionService hackRepresentationProjectionService() {
        return new HackRepresentationProjectionService();
    }

    /** Creates the service that builds the BINARY representation from generated binary text and fragments. */
    @Bean
    BinaryRepresentationProjectionService binaryRepresentationProjectionService() {
        return new BinaryRepresentationProjectionService();
    }

    /** Creates the reusable JACK parser. Each parse call keeps its own parsing state and diagnostics. */
    @Bean
    JackSourceParser jackSourceParser() {
        return new JackSourceParser();
    }

    /** Creates the reusable semantic checker. Each analysis keeps its own symbols and tree visitors. */
    @Bean
    JackSemanticAnalyzer jackSemanticAnalyzer() {
        return new JackSemanticAnalyzer();
    }

    /** Creates the AST builder, which uses a separate tree visitor for each build. */
    @Bean
    JackAstBuilder jackAstBuilder() {
        return new JackAstBuilder();
    }

    /** Connects JACK parsing, semantic checks and AST construction to the Jack compiler. */
    @Bean
    JackCompiler jackCompiler(JackSourceParser parser, JackSemanticAnalyzer analyzer, JackAstBuilder builder) {
        return new JackCompiler(parser, analyzer, builder);
    }

    /** Creates the service that checks JACK source and returns class ASTs or diagnostics. */
    @Bean
    JackCompilerService jackCompilerService(JackCompiler compiler) {
        return new JackCompilerService(compiler);
    }

    /** Creates the renderer that turns class ASTs into JACK text and records each node's text range. */
    @Bean
    JackTextRenderingService jackTextRenderingService() {
        return new JackTextRenderingService();
    }

    /** Creates the optimization service that returns class ASTs for JACK rendering and VM generation. */
    @Bean
    AstOptimizationService astOptimizationService() {
        return new AstOptimizationService();
    }

    /** Creates the service that builds OPTIMIZED_JACK from rendered JACK and the corresponding AST fragments. */
    @Bean
    OptimizedJackRepresentationProjectionService optimizedJackRepresentationProjectionService() {
        return new OptimizedJackRepresentationProjectionService();
    }

    /** Creates the text renderer used for generated VM code, OS code and bootstrap code. */
    @Bean
    VmTextRenderingService vmTextRenderingService() {
        return new VmTextRenderingService();
    }

    /** Connects the compiler stages, mapping loader and trace services to the application's compilation service. */
    @Bean
    CompilationService compilationService(
            JackCompilerService jackCompiler,
            VmCompilerService vmCompiler,
            AstOptimizationService astOptimizationService,
            JackTextRenderingService jackTextRenderingService,
            VmHackMappingSource mappings,
            HackCompilerService hackCompiler,
            BinaryCompilerService binaryCompiler,
            CompilationTraceAssemblyService traceAssembly,
            CompilationTraceValidationService validation) {
        return new CompilationService(
                jackCompiler,
                vmCompiler,
                astOptimizationService,
                jackTextRenderingService,
                mappings,
                hackCompiler,
                binaryCompiler,
                traceAssembly,
                validation);
    }

    /** Creates the service that builds a JACK representation from a submitted file and its collected fragments. */
    @Bean
    JackRepresentationProjectionService jackRepresentationProjectionService() {
        return new JackRepresentationProjectionService();
    }

    /** Creates the service that builds AST tree representations from class nodes and collected fragments. */
    @Bean
    AstRepresentationProjectionService astRepresentationProjectionService() {
        return new AstRepresentationProjectionService();
    }

    /** Creates the service that builds a VM representation from a class's VM instructions and blocks. */
    @Bean
    VmRepresentationProjectionService vmRepresentationProjectionService() {
        return new VmRepresentationProjectionService();
    }

    /** Connects the projection services that build the complete CompilationTrace. */
    @Bean
    CompilationTraceAssemblyService compilationTraceAssemblyService(
            JackRepresentationProjectionService jackProjection,
            AstRepresentationProjectionService astProjection,
            OptimizedJackRepresentationProjectionService optimizedJackProjection,
            VmRepresentationProjectionService vmProjection,
            HackRepresentationProjectionService hackProjection,
            BinaryRepresentationProjectionService binaryProjection) {
        return new CompilationTraceAssemblyService(
                jackProjection, astProjection, optimizedJackProjection, vmProjection, hackProjection, binaryProjection);
    }

    /** Creates the validator that checks representations and their relations before a trace is returned. */
    @Bean
    CompilationTraceValidationService compilationTraceValidationService() {
        return new CompilationTraceValidationService();
    }
}
