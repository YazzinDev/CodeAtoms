package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.binary.BinaryCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationResult;
import dev.yazzin.backend.nand2tetris.domain.model.vm.PreparedVmProgram;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import java.util.List;
import java.util.Optional;
import lombok.NonNull;

/**
 * Holds the submitted files, available compiler results and observations for one CompilationTrace.
 * Hack and binary results are absent when the submitted mappings are incomplete.
 */
public record CollectedCompilation(
        @NonNull List<SourceDocument> sourceDocuments,
        @NonNull JackAstCompilationResult.Success originalJackAst,
        @NonNull AstOptimizationResult astOptimizationResult,
        @NonNull List<RenderedJackClass> renderedOptimizedJackClasses,
        @NonNull PreparedVmProgram preparedVmProgram,
        @NonNull Optional<RenderedHackProgram> hackProgram,
        @NonNull Optional<BinaryCompilationResult> binaryResult,
        @NonNull CompilationObservations observations) {
    /** Copies input lists and requires Hack and binary results to be present together. */
    public CollectedCompilation {
        sourceDocuments = List.copyOf(sourceDocuments);
        renderedOptimizedJackClasses = List.copyOf(renderedOptimizedJackClasses);
        if (hackProgram.isPresent() != binaryResult.isPresent()) {
            throw new IllegalArgumentException("Hack and binary results must be present together");
        }
    }
}
