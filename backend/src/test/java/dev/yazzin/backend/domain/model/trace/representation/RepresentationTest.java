package dev.yazzin.backend.domain.model.trace.representation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.support.trace.TraceCollectionTestFactory;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Representation sequence number validation")
class RepresentationTest {
    @ParameterizedTest
    @ValueSource(ints = {-1, Integer.MIN_VALUE})
    @DisplayName("Rejects negative representation sequence numbers during construction")
    void rejectsNegativeRepresentationSequenceNumbers(int sequenceNumber) {
        // Arrange
        int invalidSequence = sequenceNumber;

        // Act
        Throwable failure =
                catchThrowable(() -> TraceCollectionTestFactory.representationWithSequenceNumber(invalidSequence));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("sequenceNumber");
    }
}
