package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.binary.RenderedBinaryProgram;
import dev.yazzin.backend.domain.model.compiler.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.PreparedVmProgram;
import java.util.List;
import lombok.NonNull;

/**
 * Holds the submitted files, successful compiler results and observations needed to build one CompilationTrace.
 * Original and optimized ASTs remain separate. Hack and binary output are required, even when their text is empty.
 */
public record CollectedCompilation(
        @NonNull List<SourceDocument> sourceDocuments,
        @NonNull JackAstCompilationResult.Success originalJackAst,
        @NonNull AstOptimizationResult astOptimizationResult,
        @NonNull List<RenderedJackClass> renderedOptimizedJackClasses,
        @NonNull PreparedVmProgram preparedVmProgram,
        @NonNull RenderedHackProgram hackProgram,
        @NonNull RenderedBinaryProgram binaryProgram,
        @NonNull CompilationObservations observations) {
    /** Copies the input and rendered-JACK lists so their pairing stays stable during trace assembly. */
    public CollectedCompilation {
        sourceDocuments = List.copyOf(sourceDocuments);
        renderedOptimizedJackClasses = List.copyOf(renderedOptimizedJackClasses);
    }
}
