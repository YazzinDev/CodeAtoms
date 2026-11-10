package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.nand2tetris.binary.BinaryCompilationResult;
import dev.yazzin.backend.domain.model.nand2tetris.hack.RenderedHackProgram;
import dev.yazzin.backend.domain.model.nand2tetris.jack.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.nand2tetris.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.nand2tetris.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.domain.model.nand2tetris.vm.PreparedVmProgram;
import dev.yazzin.backend.domain.model.shared.source.SourceDocument;
import java.util.List;
import lombok.NonNull;

/**
 * Holds the submitted files, successful compiler results and observations needed to build one CompilationTrace.
 * Original and optimized ASTs remain separate. The binary result reports the Hack ROM limit.
 */
public record CollectedCompilation(
        @NonNull List<SourceDocument> sourceDocuments,
        @NonNull JackAstCompilationResult.Success originalJackAst,
        @NonNull AstOptimizationResult astOptimizationResult,
        @NonNull List<RenderedJackClass> renderedOptimizedJackClasses,
        @NonNull PreparedVmProgram preparedVmProgram,
        @NonNull RenderedHackProgram hackProgram,
        @NonNull BinaryCompilationResult binaryResult,
        @NonNull CompilationObservations observations) {
    /** Copies the input and rendered-JACK lists so their pairing stays stable during trace assembly. */
    public CollectedCompilation {
        sourceDocuments = List.copyOf(sourceDocuments);
        renderedOptimizedJackClasses = List.copyOf(renderedOptimizedJackClasses);
    }
}
