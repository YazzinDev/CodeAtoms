package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.JackSourceFragment;
import java.util.List;
import java.util.Optional;

/**
 * Builds a JACK representation for one submitted file from its original text and collected source fragments.
 * Links each fragment to its text range in that file.
 */
public final class JackRepresentationProjectionService {
    /** Returns a JACK representation with the submitted file's unchanged text and collected fragment ranges. */
    public Representation project(
            SourceDocument source, RepresentationId representationId, List<JackSourceFragment> observedFragments) {
        List<JackSourceFragment> sourceFragments = selectSourceFragments(source, observedFragments);
        List<Fragment> fragments =
                sourceFragments.stream().map(JackSourceFragment::fragment).toList();
        TextContent content = projectText(source, sourceFragments);
        return new Representation(
                representationId,
                JackCompilationStages.JACK,
                "Jack",
                0,
                content,
                fragments,
                List.of(source.sourceFileName()));
    }

    /** Selects the fragments that belong to the given source document from the collected fragments of all files. */
    private List<JackSourceFragment> selectSourceFragments(
            SourceDocument source, List<JackSourceFragment> observedFragments) {
        return observedFragments.stream()
                .filter(observed -> observed.occurrence().document().equals(source))
                .toList();
    }

    /** Returns the original JACK text with the fragment ranges recorded while parsing it. */
    private TextContent projectText(SourceDocument source, List<JackSourceFragment> sourceFragments) {
        List<FragmentTextMapping> mappings =
                sourceFragments.stream().map(this::textMapping).toList();
        return new TextContent(source.sourceCode(), mappings, List.of(), Optional.of("jack"));
    }

    /** Links the source fragment to its recorded character range, including the final character. */
    private FragmentTextMapping textMapping(JackSourceFragment observed) {
        SourceSpan span = observed.occurrence().span();
        TextRange range = new TextRange(span.startOffset(), span.endOffset());
        return new FragmentTextMapping(observed.fragment().id(), List.of(range));
    }
}
