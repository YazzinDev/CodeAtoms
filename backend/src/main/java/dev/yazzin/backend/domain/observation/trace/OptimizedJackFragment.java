package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.nand2tetris.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.shared.source.SourceSpan;
import dev.yazzin.backend.domain.model.shared.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.shared.trace.fragment.FragmentId;
import lombok.NonNull;

/** Links an OPTIMIZED_JACK fragment to its rendered document, text range and AST fragment for trace projection. */
public record OptimizedJackFragment(
        @NonNull Fragment fragment,
        @NonNull RenderedJackClass renderedJackClass,
        @NonNull FragmentId optimizedAstFragmentId,
        @NonNull SourceSpan textSpan) {}
