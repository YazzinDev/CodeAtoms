package dev.yazzin.backend.pascal.support;

import dev.yazzin.backend.pascal.domain.compiler.StupsPascalCompiler;
import dev.yazzin.backend.pascal.domain.model.PascalCompilationResult;
import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationObservations;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationTraceObserver;
import dev.yazzin.backend.pascal.domain.service.trace.JasminRepresentationProjectionService;
import dev.yazzin.backend.pascal.domain.service.trace.PascalParseTreeRepresentationProjectionService;
import dev.yazzin.backend.pascal.domain.service.trace.PascalSourceRepresentationProjectionService;
import dev.yazzin.backend.pascal.domain.service.trace.PascalTraceAssemblyService;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;

/** Supplies complete Pascal compilations and real projection services for integration tests. */
public final class PascalTraceTestFactory {
    private PascalTraceTestFactory() {}

    /** Wires the three production projections so trace tests exercise the same representation builders. */
    public static PascalTraceAssemblyService traceAssemblyService() {
        return new PascalTraceAssemblyService(
                new PascalSourceRepresentationProjectionService(),
                new PascalParseTreeRepresentationProjectionService(),
                new JasminRepresentationProjectionService());
    }

    /** Compiles valid fixture input and retains the exact compiler result and its observation snapshot. */
    public static CollectedPascalCompilation collectedCompilation(SourceDocument sourceDocument) {
        PascalCompilationTraceObserver traceObserver = new PascalCompilationTraceObserver();
        PascalCompilationResult compilationResult = new StupsPascalCompiler().compile(sourceDocument, traceObserver);
        if (!(compilationResult instanceof PascalCompilationResult.Success compiledProgram)) {
            throw new AssertionError("Pascal fixture failed to compile: " + compilationResult);
        }
        PascalCompilationObservations observations = traceObserver.assembleCompilationObservations();
        return new CollectedPascalCompilation(sourceDocument, compiledProgram, observations);
    }
}
