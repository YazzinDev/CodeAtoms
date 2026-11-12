package dev.yazzin.backend.pascal.domain.service.trace;

import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalTextFragment;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.FragmentTextMapping;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextRange;
import java.util.List;
import java.util.Optional;

/** Builds one Jasmin representation from the compiler output and collected template ranges. */
public final class JasminRepresentationProjectionService {
    /** Associates the unchanged Jasmin output with its observed document and template fragments. */
    public Representation project(CollectedPascalCompilation collectedCompilation) {
        // Keep the observed fragments and their rendered ranges together.
        List<PascalTextFragment> jasminFragments =
                collectedCompilation.observations().jasminFragments();
        List<Fragment> fragments =
                jasminFragments.stream().map(PascalTextFragment::fragment).toList();
        List<FragmentTextMapping> fragmentTextMappings =
                jasminFragments.stream().map(this::textMapping).toList();

        // Use the rendered Jasmin text so the recorded ranges remain valid.
        String jasmin = collectedCompilation.compilationResult().jasmin();
        TextContent jasminContent = new TextContent(jasmin, fragmentTextMappings, List.of(), Optional.of("jasmin"));
        return new Representation(
                new RepresentationId("PASCAL_JASMIN"),
                "Jasmin",
                jasminContent,
                fragments,
                List.of(collectedCompilation.sourceDocument().sourceFileName()));
    }

    /** Links each fragment to the inclusive UTF-16 range measured during Jasmin rendering. */
    private FragmentTextMapping textMapping(PascalTextFragment observedFragment) {
        SourceSpan renderedSpan = observedFragment.span();
        TextRange renderedRange = new TextRange(renderedSpan.startOffset(), renderedSpan.endOffset());
        return new FragmentTextMapping(observedFragment.fragment().id(), List.of(renderedRange));
    }
}
