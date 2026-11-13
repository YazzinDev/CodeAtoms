package dev.yazzin.backend.nand2tetris.application.service;

import dev.yazzin.backend.nand2tetris.application.mapper.JackDiagnosticMapper;
import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.PreparedVmProgram;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CollectedCompilation;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CompilationObservations;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CompilationTraceObserver;
import dev.yazzin.backend.nand2tetris.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackTextRenderingService;
import dev.yazzin.backend.nand2tetris.domain.service.optimization.AstOptimizationService;
import dev.yazzin.backend.nand2tetris.domain.service.trace.CompilationTraceAssemblyService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmCompilerService;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.shared.application.model.CompilationWarning;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import java.util.List;
import java.util.Optional;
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
            @NonNull Set<OptimizationRule> enabledOptimizationRules,
            @NonNull List<VmHackMapping> vmHackMappings) {
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();

        // JACK -> AST
        JackAstCompilationResult jackAstCompilationResult =
                jackCompilerService.compile(sourceDocuments, compilationTraceObserver);
        if (jackAstCompilationResult instanceof JackAstCompilationResult.Failure jackAnalysisFailure) {
            List<CompilerDiagnostic> diagnostics = jackAnalysisFailure.diagnostics().stream()
                    .map(JackDiagnosticMapper::toCompilerDiagnostic)
                    .toList();
            return new Failure(diagnostics);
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
        Optional<RenderedHackProgram> renderedHackProgram = Optional.empty();
        boolean completeMappings = hackCompilerService.hasCompleteMappings(vmHackMappings);
        if (completeMappings) {
            renderedHackProgram = Optional.of(hackCompilerService.compile(
                    preparedVmProgram.modules(),
                    preparedVmProgram.initializeStack(),
                    vmHackMappings,
                    compilationTraceObserver));
        }

        // Hack -> Binary
        Optional<BinaryCompilationResult> binaryCompilationResult = Optional.empty();
        if (renderedHackProgram.isPresent()) {
            binaryCompilationResult = Optional.of(
                    binaryCompilerService.compile(renderedHackProgram.orElseThrow(), compilationTraceObserver));
        }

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
        List<CompilationWarning> warnings = createCompilationWarnings(binaryCompilationResult);
        return new CompilationOutcome.Success(compilationTrace, warnings);
    }

    /** Reports unavailable machine output for incomplete mappings or programs beyond the Hack ROM limit. */
    private List<CompilationWarning> createCompilationWarnings(
            Optional<BinaryCompilationResult> binaryCompilationResult) {
        if (binaryCompilationResult.isEmpty()) {
            return List.of(new CompilationWarning(
                    "INCOMPLETE_VM_HACK_MAPPINGS",
                    "VM-to-Hack mappings are incomplete. Hack and binary output are unavailable."));
        }

        return switch (binaryCompilationResult.orElseThrow()) {
            case BinaryCompilationResult.Success ignored -> List.of();
            case BinaryCompilationResult.RomLimitExceeded ignored ->
                List.of(
                        new CompilationWarning(
                                "HACK_ROM_LIMIT_EXCEEDED",
                                "The program exceeds the Hack ROM capacity of 32768 instructions or has a label beyond address 32767. Binary output is unavailable."));
        };
    }
}
