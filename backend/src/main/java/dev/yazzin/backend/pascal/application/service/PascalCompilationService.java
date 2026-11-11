package dev.yazzin.backend.pascal.application.service;

import dev.yazzin.backend.pascal.domain.compiler.StupsPascalCompiler;
import dev.yazzin.backend.pascal.domain.model.PascalCompilationResult;
import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationObservations;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationTraceObserver;
import dev.yazzin.backend.pascal.domain.service.trace.PascalTraceAssemblyService;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import java.util.List;
import lombok.RequiredArgsConstructor;

/** Compiles one Pascal program and returns a validated trace or source diagnostics. */
@RequiredArgsConstructor
public final class PascalCompilationService {
    private final StupsPascalCompiler stupsPascalCompiler;
    private final PascalTraceAssemblyService pascalTraceAssemblyService;
    private final CompilationTraceValidationService compilationTraceValidationService;

    /** Returns the complete Pascal trace or the compiler's diagnostics. */
    public CompilationOutcome compile(SourceDocument sourceDocument) {
        PascalCompilationTraceObserver pascalCompilationTraceObserver = new PascalCompilationTraceObserver();

        // Pascal -> parse tree and Jasmin
        PascalCompilationResult compilationResult =
                stupsPascalCompiler.compile(sourceDocument, pascalCompilationTraceObserver);
        if (compilationResult instanceof PascalCompilationResult.Failure failure) {
            return new CompilationOutcome.Failure(failure.diagnostics());
        }

        // Return a trace only after its complete fragment graph passes validation.
        PascalCompilationResult.Success compiledProgram = (PascalCompilationResult.Success) compilationResult;
        PascalCompilationObservations compilationObservations =
                pascalCompilationTraceObserver.assembleCompilationObservations();
        CollectedPascalCompilation collectedCompilation =
                new CollectedPascalCompilation(sourceDocument, compiledProgram, compilationObservations);
        CompilationTrace trace = pascalTraceAssemblyService.assemble(collectedCompilation);
        compilationTraceValidationService.validate(trace);
        return new CompilationOutcome.Success(trace, List.of());
    }
}
