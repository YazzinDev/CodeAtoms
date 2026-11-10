package dev.yazzin.backend.application.service;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.application.model.CompilationWarning;
import dev.yazzin.backend.application.port.VmHackMappingSource;
import dev.yazzin.backend.domain.model.nand2tetris.binary.BinaryCompilationResult;
import dev.yazzin.backend.domain.model.nand2tetris.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.nand2tetris.hack.VmHackMapping;
import dev.yazzin.backend.domain.model.nand2tetris.jack.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.nand2tetris.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.nand2tetris.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.nand2tetris.jack.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.nand2tetris.vm.PreparedVmProgram;
import dev.yazzin.backend.domain.model.shared.source.SourceDocument;
import dev.yazzin.backend.domain.model.shared.trace.CompilationTrace;
import dev.yazzin.backend.domain.observation.trace.CollectedCompilation;
import dev.yazzin.backend.domain.observation.trace.CompilationObservations;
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
import java.util.Set;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Compiles submitted JACK files and returns a validated CompilationTrace or source diagnostics. */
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

    /** Returns a validated trace and warnings or source diagnostics for the submitted JACK files. */
    public CompilationOutcome compile(
            @NonNull List<SourceDocument> sourceDocuments,
            @NonNull List<VmHackMapping> vmHackMappingReplacements,
            @NonNull Set<OptimizationRule> enabledOptimizationRules) {
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();

        // JACK -> AST
        JackAstCompilationResult jackAstCompilationResult =
                jackCompilerService.compile(sourceDocuments, compilationTraceObserver);
        if (jackAstCompilationResult instanceof JackAstCompilationResult.Failure jackAnalysisFailure) {
            return new Failure(jackAnalysisFailure.diagnostics());
        }
        JackAstCompilationResult.Success checkedJackAst = (JackAstCompilationResult.Success) jackAstCompilationResult;

        // AST -> OPTIMIZED_AST
        AstOptimizationResult astOptimizationResult = astOptimizationService.optimize(
                checkedJackAst.classes(), enabledOptimizationRules, compilationTraceObserver);

        // OPTIMIZED_AST -> OPTIMIZED_JACK
        List<RenderedJackClass> renderedOptimizedJackClasses = jackTextRenderingService.renderClasses(
                astOptimizationResult.classNodesForJackRendering(), compilationTraceObserver);

        // AST or OPTIMIZED_AST -> VM
        PreparedVmProgram preparedVmProgram =
                vmCompilerService.compile(astOptimizationResult.finalClassNodes(), compilationTraceObserver);

        // VM -> Hack
        List<VmHackMapping> defaultVmHackMappings = vmHackMappingSource.loadMappings();
        RenderedHackProgram renderedHackProgram = hackCompilerService.compile(
                preparedVmProgram.modules(),
                preparedVmProgram.initializeStack(),
                defaultVmHackMappings,
                vmHackMappingReplacements,
                compilationTraceObserver);

        // Hack -> Binary
        BinaryCompilationResult binaryCompilationResult =
                binaryCompilerService.compile(renderedHackProgram, compilationTraceObserver);

        // Build and validate the available trace.
        CompilationObservations compilationObservations = compilationTraceObserver.assembleCompilationObservations();
        CollectedCompilation collectedCompilation = new CollectedCompilation(
                sourceDocuments,
                checkedJackAst,
                astOptimizationResult,
                renderedOptimizedJackClasses,
                preparedVmProgram,
                renderedHackProgram,
                binaryCompilationResult,
                compilationObservations);
        CompilationTrace compilationTrace = compilationTraceAssemblyService.assemble(collectedCompilation);
        compilationTraceValidationService.validate(compilationTrace);
        List<CompilationWarning> warnings = switch (binaryCompilationResult) {
            case BinaryCompilationResult.Success ignored -> List.of();
            case BinaryCompilationResult.RomLimitExceeded ignored ->
                List.of(
                        new CompilationWarning(
                                "HACK_ROM_LIMIT_EXCEEDED",
                                "The program exceeds the Hack ROM capacity of 32768 instructions or has a label beyond address 32767. Binary output is unavailable."));
        };
        return new CompilationOutcome.Success(compilationTrace, warnings);
    }
}
