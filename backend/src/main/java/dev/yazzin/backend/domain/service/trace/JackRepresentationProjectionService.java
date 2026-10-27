package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import dev.yazzin.backend.domain.observation.trace.JackSourceFragment;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Builds a JACK representation from the original source and its observed fragments. */
public final class JackRepresentationProjectionService {
    /** Keeps the original text and ranges so each fragment points to the same source characters. */
    public Representation project(
            SourceDocument source, RepresentationId representationId, List<JackSourceFragment> observedFragments) {
        List<Fragment> fragments = new ArrayList<>();
        List<FragmentTextMapping> mappings = new ArrayList<>();
        for (JackSourceFragment observed : observedFragments) {
            // Observations cover all input files. Only include fragments from this file.
            if (!observed.occurrence().document().equals(source)) continue;
            SourceSpan span = observed.occurrence().span();
            TextRange range = new TextRange(span.startOffset(), span.endOffset());
            FragmentTextMapping mapping =
                    new FragmentTextMapping(observed.fragment().id(), List.of(range));
            fragments.add(observed.fragment());
            mappings.add(mapping);
        }
        TextContent content = new TextContent(source.sourceCode(), mappings);
        return new Representation(
                representationId, Stage.JACK, 0, content, fragments, Optional.of(source.sourceFileName()));
    }
}
