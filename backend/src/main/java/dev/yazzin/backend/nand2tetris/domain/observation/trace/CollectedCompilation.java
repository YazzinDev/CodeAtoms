package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.vm.PreparedVmProgram;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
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
