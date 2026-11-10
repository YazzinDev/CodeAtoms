package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.OptimizedJackFragment;
import java.util.List;
import java.util.Optional;

/**
 * Builds an OPTIMIZED_JACK representation from rendered JACK text and collected fragments.
 * Uses their recorded text ranges to make the generated code selectable in the trace viewer.
 */
public final class OptimizedJackRepresentationProjectionService {
    /** Returns one class's OPTIMIZED_JACK representation using its collected fragments and text ranges. */
    public Representation project(
            RenderedJackClass renderedOptimizedJackClass,
            SourceDocument sourceDocument,
            RepresentationId representationId,
            int sequenceNumber,
            List<OptimizedJackFragment> optimizedJackFragments) {
        List<OptimizedJackFragment> classFragments =
                selectClassFragments(renderedOptimizedJackClass, optimizedJackFragments);
        TextContent content = projectText(renderedOptimizedJackClass, classFragments);
        return new Representation(
                representationId,
                JackCompilationStages.OPTIMIZED_JACK,
                "Optimized Jack",
                sequenceNumber,
                content,
                classFragments.stream().map(OptimizedJackFragment::fragment).toList(),
                List.of(sourceDocument.sourceFileName()));
    }

    /** Selects fragments from this rendered document, keeping separate classes and optimization steps apart. */
    private List<OptimizedJackFragment> selectClassFragments(
            RenderedJackClass renderedOptimizedJackClass, List<OptimizedJackFragment> optimizedJackFragments) {
        return optimizedJackFragments.stream()
                .filter(fragment -> fragment.renderedJackClass() == renderedOptimizedJackClass)
                .toList();
    }

    /** Links the collected fragments to their ranges in the generated JACK text. */
    private TextContent projectText(
            RenderedJackClass renderedOptimizedJackClass, List<OptimizedJackFragment> classFragments) {
        List<FragmentTextMapping> mappings =
                classFragments.stream().map(this::textMapping).toList();
        return new TextContent(renderedOptimizedJackClass.text(), mappings, List.of(), Optional.of("jack"));
    }

    /** Keeps the inclusive text range recorded for one generated JACK fragment. */
    private FragmentTextMapping textMapping(OptimizedJackFragment optimizedJackFragment) {
        TextRange range = new TextRange(
                optimizedJackFragment.textSpan().startOffset(),
                optimizedJackFragment.textSpan().endOffset());
        return new FragmentTextMapping(optimizedJackFragment.fragment().id(), List.of(range));
    }
}
