package dev.yazzin.backend.pascal.domain.service.trace;

import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Builds the Pascal, parse-tree and Jasmin representations from a complete collected compilation. */
@RequiredArgsConstructor
public final class PascalTraceAssemblyService {
    @NonNull
    private final PascalSourceRepresentationProjectionService pascalSourceRepresentationProjectionService;

    @NonNull
    private final PascalParseTreeRepresentationProjectionService pascalParseTreeRepresentationProjectionService;

    @NonNull
    private final JasminRepresentationProjectionService jasminRepresentationProjectionService;

    /** Projects the three views in display order and includes the collected relations without creating fragments. */
    public CompilationTrace assemble(CollectedPascalCompilation collectedCompilation) {
        Representation sourceRepresentation = pascalSourceRepresentationProjectionService.project(collectedCompilation);
        Representation parseTreeRepresentation =
                pascalParseTreeRepresentationProjectionService.project(collectedCompilation);
        Representation jasminRepresentation = jasminRepresentationProjectionService.project(collectedCompilation);
        return new CompilationTrace(
                List.of(sourceRepresentation, parseTreeRepresentation, jasminRepresentation),
                collectedCompilation.observations().relations(),
                List.of());
    }
}
