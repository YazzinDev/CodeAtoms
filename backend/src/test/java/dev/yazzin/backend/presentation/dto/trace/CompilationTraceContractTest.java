package dev.yazzin.backend.presentation.dto.trace;

import static dev.yazzin.backend.assertions.CompilationTraceDtoAssert.assertThatTraceDto;
import static dev.yazzin.backend.assertions.CompilationTraceJsonAssert.assertThatTraceJson;
import static dev.yazzin.backend.assertions.ConstraintViolationsAssert.assertThatViolations;
import static dev.yazzin.backend.support.trace.TraceContractSamples.*;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.assertions.ValidationFailure;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.representation.Stage;
import dev.yazzin.backend.presentation.dto.trace.representation.content.TreeContentDto;
import dev.yazzin.backend.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.trace.TraceContractFixtures;
import dev.yazzin.backend.support.trace.TraceContractJson;
import dev.yazzin.backend.support.trace.TraceDtoTestFactory;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@DisplayName("Compilation trace DTO mapping and JSON serialization")
class CompilationTraceContractTest {
    private static final ValidationFailure NEGATIVE_TEXT_OFFSET = new ValidationFailure(
            "representations[0].content.fragmentMappings[0].ranges[0].startOffset", PositiveOrZero.class);
    private static final ValidationFailure MISSING_LEAF_IDENTIFIER =
            new ValidationFailure("roots[0].children[0].fragmentId", NotNull.class);

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private Validator validator;

    @Autowired
    private CompilationTraceDtoMapper traceMapper;

    @Test
    @DisplayName("CompilationTraceDto JSON matches the independent trace-contract fixtures")
    void configuredApplicationMapperMatchesSharedFrontendFixtures() throws Exception {
        // Arrange
        Map<String, JsonNode> expectedDocuments = TraceContractJson.expectedDocuments(objectMapper);

        // Act
        Map<String, JsonNode> generatedDocuments = TraceContractJson.generatedDocuments(objectMapper, traceMapper);

        // Assert
        assertThat(generatedDocuments)
                .as("shared fixtures; regenerate deliberately with exportTraceContractFixture")
                .containsExactlyInAnyOrderEntriesOf(expectedDocuments);
    }

    @Test
    @DisplayName("The Jack, AST and VM fixture passes DTO validation")
    void assignmentTracePassesDtoValidation() {
        // Arrange
        CompilationTraceDto traceDto = traceMapper.toDto(TraceContractFixtures.assignmentTrace());

        // Act
        Set<ConstraintViolation<CompilationTraceDto>> violations = validator.validate(traceDto);

        // Assert
        assertThatViolations(violations).hasNoViolations();
    }

    @Test
    @DisplayName("DTO validation allows empty optimization targets")
    void optimizationTracePassesDtoValidation() {
        // Arrange
        CompilationTraceDto traceDto = traceMapper.toDto(TraceContractFixtures.optimizationTrace());

        // Act
        Set<ConstraintViolation<CompilationTraceDto>> violations = validator.validate(traceDto);

        // Assert
        assertThatViolations(violations).hasNoViolations();
    }

    @Test
    @DisplayName("DTO validation reports a negative text offset")
    void cascadesJakartaValidationIntoTextRanges() {
        // Arrange
        CompilationTraceDto invalidTrace = TraceDtoTestFactory.invalidTextRange();

        // Act
        Set<ConstraintViolation<CompilationTraceDto>> violations = validator.validate(invalidTrace);

        // Assert
        assertThatViolations(violations).hasExactlyFailures(NEGATIVE_TEXT_OFFSET);
    }

    @Test
    @DisplayName("DTO validation reports a missing fragment ID in an AST child")
    void cascadesJakartaValidationIntoRecursiveTreeChildren() {
        // Arrange
        TreeContentDto invalidTree = TraceDtoTestFactory.treeWithMissingLeafIdentifier();

        // Act
        Set<ConstraintViolation<TreeContentDto>> violations = validator.validate(invalidTree);

        // Assert
        assertThatViolations(violations).hasExactlyFailures(MISSING_LEAF_IDENTIFIER);
    }

    @Test
    @DisplayName("Serializes IDs as strings and writes the fields expected by the frontend")
    void serializesTraceUsingFrontendJsonFields() {
        // Arrange
        CompilationTraceDto traceDto = traceMapper.toDto(TraceContractFixtures.assignmentTrace());

        // Act
        JsonNode serializedTrace = objectMapper.readTree(objectMapper.writeValueAsString(traceDto));

        // Assert
        assertThatTraceJson(serializedTrace)
                .hasOnlyTraceFields()
                .hasOnlyRelationFields()
                .hasStringIds()
                .hasTextRepresentationFields(Stage.JACK)
                .hasTreeRepresentationFields(Stage.AST);
    }

    @Test
    @DisplayName("CompilationTraceDto serializes sorted relation endpoint IDs and empty optimization targets")
    void serializesOptimizationRelationsWithoutLosingEndpoints() {
        // Arrange
        CompilationTraceDto traceDto = traceMapper.toDto(TraceContractFixtures.optimizationTrace());

        // Act
        JsonNode serializedTrace = objectMapper.readTree(objectMapper.writeValueAsString(traceDto));

        // Assert
        assertThatTraceJson(serializedTrace)
                .hasSortedRelationEndpoints(
                        MANY_TO_MANY_OPTIMIZATION,
                        List.of(RIGHT_OPERAND, LEFT_OPERAND),
                        List.of(OPTIMIZED_RIGHT_OPERAND, OPTIMIZED_LEFT_OPERAND))
                .hasEmptyTargets(ELIMINATION);
    }

    @Test
    @DisplayName("CompilationTraceDto fragment ranges select the expected JACK and VM text")
    void preservesFragmentTextRangesDuringDtoMapping() {
        // Arrange
        CompilationTrace trace = TraceContractFixtures.assignmentTrace();

        // Act
        CompilationTraceDto traceDto = traceMapper.toDto(trace);

        // Assert
        assertThatTraceDto(traceDto)
                .hasStageTextContaining(Stage.JACK, FIXTURE_COMMENT, WINDOWS_LINE_ENDING)
                .hasFragmentTextRanges(Stage.JACK, JACK_TARGET, TARGET_TEXT)
                .hasFragmentTextRanges(Stage.VM, VM_EXPRESSION, EXPRESSION_OPERANDS_TEXT, EXPRESSION_OPERATOR_TEXT);
    }
}
