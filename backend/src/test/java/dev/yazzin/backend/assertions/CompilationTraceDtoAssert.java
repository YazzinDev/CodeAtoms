package dev.yazzin.backend.assertions;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.presentation.dto.trace.CompilationTraceDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.RepresentationDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.FragmentTextMappingDto;
import dev.yazzin.backend.shared.presentation.dto.trace.representation.content.TextContentDto;
import java.util.List;
import org.assertj.core.api.AbstractAssert;

/** Assertions for text and fragment mappings exported to the frontend. */
public final class CompilationTraceDtoAssert extends AbstractAssert<CompilationTraceDtoAssert, CompilationTraceDto> {
    private CompilationTraceDtoAssert(CompilationTraceDto trace) {
        super(trace, CompilationTraceDtoAssert.class);
    }

    /**
     * Starts assertions on the DTO produced by the backend mapper.
     *
     * @param trace the mapped compilation trace
     * @return assertions for that trace
     */
    public static CompilationTraceDtoAssert assertThatTraceDto(CompilationTraceDto trace) {
        return new CompilationTraceDtoAssert(trace);
    }

    /**
     * Checks that the text of a representation contains every expected string. Use this to verify
     * that mapping preserves comments and line endings.
     *
     * @param displayName the representation to inspect
     * @param expectedText strings that must remain in its text
     * @return this assertion for chaining
     */
    public CompilationTraceDtoAssert hasRepresentationTextContaining(String displayName, String... expectedText) {
        assertThat(textContent(displayName).text())
                .as("preserved source text for %s", displayName)
                .contains(expectedText);
        return this;
    }

    /**
     * Checks the text covered by each range of a fragment, in range order. Offsets count UTF-16 code
     * units and include the last character. Each expected string corresponds to one range, including
     * fragments with several ranges.
     *
     * @param displayName the representation containing the fragment
     * @param fragmentId the fragment whose text mappings are checked
     * @param expectedTexts the exact text of each range, in order
     * @return this assertion for chaining
     */
    public CompilationTraceDtoAssert hasFragmentTextRanges(
            String displayName, FragmentId fragmentId, String... expectedTexts) {
        TextContentDto content = textContent(displayName);
        FragmentTextMappingDto mapping = content.fragmentTextMappings().stream()
                .filter(candidateMapping -> candidateMapping.fragmentId().equals(fragmentId.value()))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing text mapping: " + fragmentId.value()));
        // String slicing excludes its upper boundary. The transport includes the final character.
        List<String> fragmentTexts = mapping.ranges().stream()
                .map(range -> content.text().substring(range.startOffset(), range.endOffset() + 1))
                .toList();
        assertThat(fragmentTexts)
                .as("text ranges for fragment %s in %s", fragmentId.value(), displayName)
                .containsExactly(expectedTexts);
        return this;
    }

    private TextContentDto textContent(String displayName) {
        isNotNull();
        RepresentationDto representation = actual.representations().stream()
                .filter(candidateRepresentation ->
                        candidateRepresentation.displayName().equals(displayName))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing representation: " + displayName));
        assertThat(representation.content())
                .as("text payload for %s", displayName)
                .isInstanceOf(TextContentDto.class);
        return (TextContentDto) representation.content();
    }
}
