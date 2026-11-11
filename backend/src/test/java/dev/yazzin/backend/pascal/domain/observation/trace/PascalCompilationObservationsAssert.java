package dev.yazzin.backend.pascal.domain.observation.trace;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import java.util.List;
import org.assertj.core.api.AbstractAssert;

/** Checks source roles, text ranges and containment in one Pascal observation snapshot. */
final class PascalCompilationObservationsAssert
        extends AbstractAssert<PascalCompilationObservationsAssert, PascalCompilationObservations> {
    private final String sourceCode;

    private PascalCompilationObservationsAssert(
            PascalCompilationObservations observations, SourceDocument sourceDocument) {
        super(observations, PascalCompilationObservationsAssert.class);
        sourceCode = sourceDocument.sourceCode();
    }

    /** Starts assertions on the observed fragments of one submitted source document. */
    static PascalCompilationObservationsAssert assertThatPascalObservations(
            PascalCompilationObservations observations, SourceDocument sourceDocument) {
        return new PascalCompilationObservationsAssert(observations, sourceDocument);
    }

    /** Checks every occurrence of a role so duplicate fragments and missing declarations are visible. */
    PascalCompilationObservationsAssert hasSourceTexts(PascalFragmentType fragmentType, String... expectedTexts) {
        isNotNull();
        assertThat(actual.sourceFragments())
                .filteredOn(sourceFragment -> sourceFragment.fragment().type() == fragmentType)
                .extracting(sourceFragment -> sourceText(sourceFragment.span()))
                .as("source occurrences of %s", fragmentType)
                .containsExactly(expectedTexts);
        return this;
    }

    /** Distinguishes equal identifier spellings by their exact source positions. */
    PascalCompilationObservationsAssert hasSourceSpans(PascalFragmentType fragmentType, SourceSpan... expectedSpans) {
        isNotNull();
        assertThat(actual.sourceFragments())
                .filteredOn(sourceFragment -> sourceFragment.fragment().type() == fragmentType)
                .extracting(PascalTextFragment::span)
                .as("source positions of %s", fragmentType)
                .containsExactly(expectedSpans);
        return this;
    }

    /** Reads the observed inclusive UTF-16 span from the submitted text. */
    private String sourceText(SourceSpan sourceSpan) {
        return sourceCode.substring(sourceSpan.startOffset(), sourceSpan.endOffset() + 1);
    }

    /** Checks a direct source parent when both roles have exactly one occurrence in the test document. */
    PascalCompilationObservationsAssert hasSourceContainment(
            PascalFragmentType parentType, PascalFragmentType childType) {
        FragmentId parentId = singleSourceFragmentId(parentType);
        FragmentId childId = singleSourceFragmentId(childType);
        assertThat(actual.relations())
                .as("%s contains %s", parentType, childType)
                .anySatisfy(relation -> {
                    assertThat(relation.type()).isEqualTo(RelationType.CONTAINS);
                    assertThat(relation.sources()).containsExactly(parentId);
                    assertThat(relation.targets()).containsExactly(childId);
                });
        return this;
    }

    /** Resolves a unique source role without depending on generated fragment identifiers. */
    private FragmentId singleSourceFragmentId(PascalFragmentType fragmentType) {
        List<FragmentId> fragmentIds = actual.sourceFragments().stream()
                .filter(sourceFragment -> sourceFragment.fragment().type() == fragmentType)
                .map(sourceFragment -> sourceFragment.fragment().id())
                .toList();
        assertThat(fragmentIds).as("one source occurrence of %s", fragmentType).hasSize(1);
        return fragmentIds.getFirst();
    }
}
