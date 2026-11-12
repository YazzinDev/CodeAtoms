package dev.yazzin.backend.pascal.domain.service.trace;

import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalTextFragment;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.FragmentTextMapping;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextRange;
import java.util.List;
import java.util.Optional;

/** Builds one Pascal source representation from the submitted text and collected source ranges. */
public final class PascalSourceRepresentationProjectionService {
    /** Preserves the submitted text and associates its characters with the observed source fragments. */
    public Representation project(CollectedPascalCompilation collectedCompilation) {
        // Keep the observed fragments and their source ranges together.
        SourceDocument sourceDocument = collectedCompilation.sourceDocument();
        List<PascalTextFragment> sourceFragments =
                collectedCompilation.observations().sourceFragments();
        List<Fragment> fragments =
                sourceFragments.stream().map(PascalTextFragment::fragment).toList();
        List<FragmentTextMapping> fragmentTextMappings =
                sourceFragments.stream().map(this::textMapping).toList();

        // Use the submitted text so the recorded ranges remain valid.
        TextContent sourceContent =
                new TextContent(sourceDocument.sourceCode(), fragmentTextMappings, List.of(), Optional.of("pascal"));
        return new Representation(
                new RepresentationId("PASCAL_SOURCE"),
                "Pascal",
                sourceContent,
                fragments,
                List.of(sourceDocument.sourceFileName()));
    }

    /** Links each fragment to its recorded inclusive UTF-16 source range. */
    private FragmentTextMapping textMapping(PascalTextFragment observedFragment) {
        SourceSpan sourceSpan = observedFragment.span();
        TextRange sourceRange = new TextRange(sourceSpan.startOffset(), sourceSpan.endOffset());
        return new FragmentTextMapping(observedFragment.fragment().id(), List.of(sourceRange));
    }
}
