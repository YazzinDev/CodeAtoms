package dev.yazzin.backend.shared.domain.model.trace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("OptimizationStep rule identifiers")
class OptimizationStepTest {
    @Test
    @DisplayName("A producer can provide its own optimization rule identifier")
    void acceptsProducerDefinedRule() {
        // Arrange
        String rule = "CUSTOM_OPTIMIZATION";

        // Act
        OptimizationStep step = new OptimizationStep(
                rule,
                "Simplify the expression",
                "Example.pas",
                List.of(new RepresentationId("before")),
                List.of(new RepresentationId("after")),
                new RelationId("relation"));

        // Assert
        assertThat(step.rule()).isEqualTo(rule);
    }

    @Test
    @DisplayName("A blank optimization rule identifier is rejected")
    void rejectsBlankRule() {
        // Arrange
        String rule = " ";

        // Act
        Throwable failure = catchThrowable(() -> new OptimizationStep(
                rule,
                "Simplify the expression",
                "Example.pas",
                List.of(new RepresentationId("before")),
                List.of(new RepresentationId("after")),
                new RelationId("relation")));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("rule");
    }
}
