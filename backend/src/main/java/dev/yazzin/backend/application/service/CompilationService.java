package dev.yazzin.backend.application.service;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.application.port.VmHackMappingSource;
import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.compiler.hack.VmHackMapping;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.PreparedVmProgram;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.observation.trace.CollectedCompilation;
import dev.yazzin.backend.domain.observation.trace.CompilationTraceObserver;
import dev.yazzin.backend.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.domain.service.trace.CompilationTraceAssemblyService;
import dev.yazzin.backend.domain.service.trace.CompilationTraceValidationService;
import dev.yazzin.backend.domain.service.vm.VmCompilerService;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Compiles submitted JACK files through binary and returns a validated CompilationTrace or source diagnostics. */
@RequiredArgsConstructor
public class CompilationService {
    @NonNull
    private final JackCompilerService jackCompilerService;

    @NonNull
    private final VmCompilerService vmCompilerService;

    @NonNull
    private final AstOptimizationService astOptimizationService;

    @NonNull
    private final JackTextRenderingService jackTextRenderingService;

    @NonNull
    private final VmHackMappingSource vmHackMappingSource;

    @NonNull
    private final HackCompilerService hackCompilerService;

    @NonNull
    private final BinaryCompilerService binaryCompilerService;

    @NonNull
    private final CompilationTraceAssemblyService compilationTraceAssemblyService;

    @NonNull
    private final CompilationTraceValidationService compilationTraceValidationService;

    /** Compiles the submitted JACK files with the default VM-to-Hack mappings and returns the checked trace. */
    public CompilationOutcome compile(@NonNull List<SourceDocument> sourceDocuments) {
        return compile(sourceDocuments, List.of());
    }

    /** Compiles the submitted JACK files with the given mapping replacements. Returns the complete trace after validation. */
    public CompilationOutcome compile(
            @NonNull List<SourceDocument> sourceDocuments, @NonNull List<VmHackMapping> vmHackMappingReplacements) {
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();

        // JACK -> AST
        JackAstCompilationResult jackAstCompilationResult =
                jackCompilerService.compile(sourceDocuments, compilationTraceObserver);
        if (jackAstCompilationResult instanceof JackAstCompilationResult.Failure jackAnalysisFailure) {
            return new Failure(jackAnalysisFailure.diagnostics());
        }
        JackAstCompilationResult.Success checkedJackAst = (JackAstCompilationResult.Success) jackAstCompilationResult;

        // AST -> OPTIMIZED_AST
        AstOptimizationResult astOptimizationResult =
                astOptimizationService.optimize(checkedJackAst.classes(), compilationTraceObserver);

        // OPTIMIZED_AST -> OPTIMIZED_JACK
        // TODO: Render a separate JACK representation for the AST saved after each optimization step.
        List<RenderedJackClass> renderedOptimizedJackClasses = jackTextRenderingService.renderClasses(
                astOptimizationResult.optimizedClassNodes(), compilationTraceObserver);

        // OPTIMIZED_AST -> VM
        PreparedVmProgram preparedVmProgram =
                vmCompilerService.compile(astOptimizationResult.optimizedClassNodes(), compilationTraceObserver);

        // VM -> Hack
        List<VmHackMapping> defaultVmHackMappings = vmHackMappingSource.loadMappings();
        RenderedHackProgram renderedHackProgram = hackCompilerService.compile(
                preparedVmProgram.modules(),
                preparedVmProgram.initializeStack(),
                defaultVmHackMappings,
                vmHackMappingReplacements,
                compilationTraceObserver);

        // Hack -> Binary
        RenderedBinaryProgram renderedBinaryProgram =
                binaryCompilerService.compile(renderedHackProgram, compilationTraceObserver);

        // Build and validate the complete trace.
        CollectedCompilation collectedCompilation = new CollectedCompilation(
                sourceDocuments,
                checkedJackAst,
                astOptimizationResult,
                renderedOptimizedJackClasses,
                preparedVmProgram,
                renderedHackProgram,
                renderedBinaryProgram,
                compilationTraceObserver.collectedObservations());
        CompilationTrace compilationTrace = compilationTraceAssemblyService.assemble(collectedCompilation);
        compilationTraceValidationService.validate(compilationTrace);
        return new CompilationOutcome.Success(compilationTrace);
    }
}
