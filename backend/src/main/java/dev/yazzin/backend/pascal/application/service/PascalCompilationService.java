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
import java.util.List;
import lombok.RequiredArgsConstructor;

/** Compiles one Pascal program and returns a trace or source diagnostics. */
@RequiredArgsConstructor
public final class PascalCompilationService {
    private final StupsPascalCompiler stupsPascalCompiler;
    private final PascalTraceAssemblyService pascalTraceAssemblyService;

    /** Returns the complete Pascal trace or the compiler's diagnostics. */
    public CompilationOutcome compile(SourceDocument sourceDocument) {
        PascalCompilationTraceObserver pascalCompilationTraceObserver = new PascalCompilationTraceObserver();

        // Pascal -> parse tree and Jasmin
        PascalCompilationResult compilationResult =
                stupsPascalCompiler.compile(sourceDocument, pascalCompilationTraceObserver);
        if (compilationResult instanceof PascalCompilationResult.Failure failure) {
            return new CompilationOutcome.Failure(failure.diagnostics());
        }

        // Assemble the trace from the collected Pascal fragments and relations.
        PascalCompilationResult.Success compiledProgram = (PascalCompilationResult.Success) compilationResult;
        PascalCompilationObservations compilationObservations =
                pascalCompilationTraceObserver.assembleCompilationObservations();
        CollectedPascalCompilation collectedCompilation =
                new CollectedPascalCompilation(sourceDocument, compiledProgram, compilationObservations);
        CompilationTrace trace = pascalTraceAssemblyService.assemble(collectedCompilation);
        return new CompilationOutcome.Success(trace, List.of());
    }
}
