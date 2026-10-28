package dev.yazzin.backend.application.service;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.application.port.VmHackMappingSource;
import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.compiler.hack.VmHackMapping;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.PreparedVmProgram;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.observation.trace.CollectedCompilation;
import dev.yazzin.backend.domain.observation.trace.CompilationTraceObserver;
import dev.yazzin.backend.domain.service.binary.BinaryCompilerService;
import dev.yazzin.backend.domain.service.hack.HackCompilerService;
import dev.yazzin.backend.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.domain.service.trace.CompilationTraceAssemblyService;
import dev.yazzin.backend.domain.service.trace.CompilationTraceValidationService;
import dev.yazzin.backend.domain.service.vm.VmCompilerService;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Coordinates program compilation for the trace use case. */
@RequiredArgsConstructor
public class CompilationService {
    @NonNull
    private final JackCompilerService jackCompilerService;

    @NonNull
    private final VmCompilerService vmCompilerService;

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

    /** Publishes a trace only after all stages compile and the complete graph validates. */
    public CompilationOutcome compile(@NonNull List<SourceDocument> sourceDocuments) {
        return compile(sourceDocuments, List.of());
    }

    /** Compiles the JACK documents with one observer. VM-to-Hack mapping replacements apply only to this run. */
    public CompilationOutcome compile(
            @NonNull List<SourceDocument> sourceDocuments, @NonNull List<VmHackMapping> vmHackMappingReplacements) {
        CompilationTraceObserver compilationTraceObserver = new CompilationTraceObserver();

        // JACK -> AST
        JackAstCompilationResult jackCompilation =
                jackCompilerService.compile(sourceDocuments, compilationTraceObserver);
        if (jackCompilation instanceof JackAstCompilationResult.Failure failure) {
            return new Failure(failure.diagnostics());
        }
        JackAstCompilationResult.Success astCompilation = (JackAstCompilationResult.Success) jackCompilation;
        List<ClassNode> classes = astCompilation.classes();

        // AST -> VM
        PreparedVmProgram preparedVmProgram = vmCompilerService.compile(classes, compilationTraceObserver);

        // VM -> Hack
        List<VmHackMapping> defaultVmHackMappings = vmHackMappingSource.loadMappings();
        RenderedHackProgram renderedHackProgram = hackCompilerService.compile(
                preparedVmProgram.modules(),
                preparedVmProgram.initializeStack(),
                defaultVmHackMappings,
                vmHackMappingReplacements,
                compilationTraceObserver);

        // Hack -> Binary
        binaryCompilerService.compile(renderedHackProgram, compilationTraceObserver);

        // Build and validate the complete trace.
        CollectedCompilation collectedCompilation = compilationTraceObserver.collectedCompilation();
        CompilationTrace compilationTrace = compilationTraceAssemblyService.assemble(
                sourceDocuments, classes, preparedVmProgram.modules(), collectedCompilation);
        compilationTraceValidationService.validate(compilationTrace);
        return new CompilationOutcome.Success(compilationTrace);
    }
}
