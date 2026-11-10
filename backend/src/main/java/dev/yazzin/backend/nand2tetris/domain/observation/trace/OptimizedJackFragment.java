package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.jack.RenderedJackClass;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import lombok.NonNull;

/** Links an OPTIMIZED_JACK fragment to its rendered document, text range and AST fragment for trace projection. */
public record OptimizedJackFragment(
        @NonNull Fragment fragment,
        @NonNull RenderedJackClass renderedJackClass,
        @NonNull FragmentId optimizedAstFragmentId,
        @NonNull SourceSpan textSpan) {}
