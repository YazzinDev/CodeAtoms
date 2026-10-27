package dev.yazzin.backend.config;

import dev.yazzin.backend.application.port.VmHackMappingSource;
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
import dev.yazzin.backend.domain.service.trace.*;
import dev.yazzin.backend.domain.service.vm.*;
import dev.yazzin.backend.domain.service.vm.VmCompilerService;
import dev.yazzin.backend.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.infrastructure.os.OsVmModuleLoader;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Configures the services and dependencies used for compilation. */
@Configuration(proxyBeanMethods = false)
public class CompilerConfiguration {
    /** Supplies binary encoding and rendering as one Domain operation. */
    @Bean
    BinaryCompilerService binaryCompilerService() {
        return new BinaryCompilerService(new BinaryCompiler(), new BinaryTextRenderingService());
    }

    /** Supplies Hack translation and rendering without resource access in Domain. */
    @Bean
    HackCompilerService hackCompilerService() {
        return new HackCompilerService(new HackCompiler(), new HackTextRenderingService());
    }

    /** Supplies VM generation and rendering independently of Jack source analysis. */
    @Bean
    VmCompilerService vmCompilerService(
            VmTextRenderingService vmTextRenderingService, VmProgramPreparationService vmProgramPreparationService) {
        return new VmCompilerService(new VmCompiler(), vmTextRenderingService, vmProgramPreparationService);
    }

    /** Loads the mapping resource through the Application port on each compilation. */
    @Bean
    VmHackMappingSource vmHackMappingSource() {
        return new ClasspathVmHackMappingSource();
    }

    /** Selects OS modules and startup mode before Hack translation. */
    @Bean
    VmProgramPreparationService vmProgramPreparationService(
            VmProgramAssemblyService assembly,
            VmLibrarySelectionService selection,
            VmTextRenderingService renderer,
            VmBootstrapService vmBootstrapService) {
        return new VmProgramPreparationService(assembly, selection, renderer, vmBootstrapService);
    }

    /** Builds the VM startup instructions before Hack translation begins. */
    @Bean
    VmBootstrapService vmBootstrapService(VmTextRenderingService vmTextRenderingService) {
        return new VmBootstrapService(vmTextRenderingService);
    }

    /** Selects complete called OS functions while preserving their VM instruction objects. */
    @Bean
    VmLibrarySelectionService vmLibrarySelectionService(VmTextRenderingService renderer) {
        return new VmLibrarySelectionService(renderer);
    }

    /** Loads fixed OS files outside Domain and supplies project-class replacement. */
    @Bean
    VmProgramAssemblyService vmProgramAssemblyService() {
        OsVmModuleLoader loader = new OsVmModuleLoader();
        return new VmProgramAssemblyService(loader.loadModules());
    }

    /** Supplies the shared Hack representation without assigning it to a source file. */
    @Bean
    HackRepresentationProjectionService hackRepresentationProjectionService() {
        return new HackRepresentationProjectionService();
    }

    /** Supplies the shared binary representation with observed word ranges. */
    @Bean
    BinaryRepresentationProjectionService binaryRepresentationProjectionService() {
        return new BinaryRepresentationProjectionService();
    }

    /** Shares the parser while each call owns its recognizers and diagnostics. */
    @Bean
    JackSourceParser jackSourceParser() {
        return new JackSourceParser();
    }

    /** Shares the analyzer while each call owns its symbols and visitors. */
    @Bean
    JackSemanticAnalyzer jackSemanticAnalyzer() {
        return new JackSemanticAnalyzer();
    }

    /** Shares the AST builder while each build creates its own visitor. */
    @Bean
    JackAstBuilder jackAstBuilder() {
        return new JackAstBuilder();
    }

    /** Connects the three source-analysis phases to the Jack compiler. */
    @Bean
    JackCompiler jackCompiler(JackSourceParser parser, JackSemanticAnalyzer analyzer, JackAstBuilder builder) {
        return new JackCompiler(parser, analyzer, builder);
    }

    /** Keeps source analysis available independently of all later compiler stages. */
    @Bean
    JackCompilerService jackCompilerService(JackCompiler compiler) {
        return new JackCompilerService(compiler);
    }

    /** Makes VM rendering available to generated project modules and selected OS modules. */
    @Bean
    VmTextRenderingService vmTextRenderingService() {
        return new VmTextRenderingService();
    }

    /** Connects the compilation service to Domain services and the resource-loading port. */
    @Bean
    CompilationService compilationService(
            JackCompilerService jackCompiler,
            VmCompilerService vmCompiler,
            VmHackMappingSource mappings,
            HackCompilerService hackCompiler,
            BinaryCompilerService binaryCompiler,
            CompilationTraceAssemblyService traceAssembly,
            CompilationTraceValidationService validation) {
        return new CompilationService(
                jackCompiler, vmCompiler, mappings, hackCompiler, binaryCompiler, traceAssembly, validation);
    }

    /** Projects original JACK text and its observed source ranges. */
    @Bean
    JackRepresentationProjectionService jackRepresentationProjectionService() {
        return new JackRepresentationProjectionService();
    }

    /** Projects the existing AST nodes into the exported tree. */
    @Bean
    AstRepresentationProjectionService astRepresentationProjectionService() {
        return new AstRepresentationProjectionService();
    }

    /** Projects observed VM instructions and their enclosing blocks. */
    @Bean
    VmRepresentationProjectionService vmRepresentationProjectionService() {
        return new VmRepresentationProjectionService();
    }

    /** Combines per-file representations without merging their texts. */
    @Bean
    CompilationTraceAssemblyService compilationTraceAssemblyService(
            JackRepresentationProjectionService jackProjection,
            AstRepresentationProjectionService astProjection,
            VmRepresentationProjectionService vmProjection,
            HackRepresentationProjectionService hackProjection,
            BinaryRepresentationProjectionService binaryProjection) {
        return new CompilationTraceAssemblyService(
                jackProjection, astProjection, vmProjection, hackProjection, binaryProjection);
    }

    /** Checks complete trace graphs before compilation reports success. */
    @Bean
    CompilationTraceValidationService compilationTraceValidationService() {
        return new CompilationTraceValidationService();
    }
}
