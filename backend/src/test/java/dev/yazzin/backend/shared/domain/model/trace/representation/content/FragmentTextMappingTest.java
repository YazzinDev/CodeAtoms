package dev.yazzin.backend.shared.domain.model.trace.representation.content;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import dev.yazzin.backend.support.trace.TraceCollectionTestFactory.MutableTextRanges;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("FragmentTextMapping range ownership")
class FragmentTextMappingTest {
    @Test
    @DisplayName("Clearing the source ranges does not change the fragment text mapping")
    void copiesTextRangesDuringConstruction() {
        // Arrange
        MutableTextRanges fixture = TraceCollectionTestFactory.textMappingWithMutableRanges();
        List<TextRange> expectedRanges = List.copyOf(fixture.ranges());

        // Act
        fixture.ranges().clear();

        // Assert
        assertThat(fixture.textMapping().ranges()).containsExactlyElementsOf(expectedRanges);
    }
}
