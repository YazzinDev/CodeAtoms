package dev.yazzin.backend.presentation.dto.trace;

import static dev.yazzin.backend.assertions.CompilationTraceDtoAssert.assertThatTraceDto;
import static dev.yazzin.backend.assertions.CompilationTraceJsonAssert.assertThatTraceJson;
import static dev.yazzin.backend.assertions.ConstraintViolationsAssert.assertThatViolations;
import static dev.yazzin.backend.support.trace.TraceContractSamples.*;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.assertions.ValidationFailure;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.domain.service.trace.CompilationTraceValidationService;
import dev.yazzin.backend.presentation.dto.trace.fragment.FragmentDto;
import dev.yazzin.backend.presentation.dto.trace.representation.RepresentationDto;
import dev.yazzin.backend.presentation.dto.trace.representation.content.TextContentDto;
import dev.yazzin.backend.presentation.dto.trace.representation.content.TreeContentDto;
import dev.yazzin.backend.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.trace.TraceContractFixtures;
import dev.yazzin.backend.support.trace.TraceContractJson;
import dev.yazzin.backend.support.trace.TraceDtoTestFactory;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import jakarta.validation.constraints.NotBlank;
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
            "representations[0].content.fragmentTextMappings[0].ranges[0].startOffset", PositiveOrZero.class);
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
    @DisplayName("A producer-defined stage and fragment type pass domain and DTO validation")
    void customStagePassesValidation() {
        // Arrange
        CompilationTrace trace = TraceContractFixtures.customStageTrace();

        // Act
        new CompilationTraceValidationService().validate(trace);
        CompilationTraceDto traceDto = traceMapper.toDto(trace);

        // Assert
        assertThatViolations(validator.validate(traceDto)).hasNoViolations();
        assertThat(traceDto.representations().getFirst().stage()).isEqualTo("PASCAL_SOURCE");
        assertThat(traceDto.representations().getFirst().displayName()).isEqualTo("Pascal source");
        assertThat(((TextContentDto) traceDto.representations().getFirst().content()).syntax())
                .isEqualTo("pascal");
        assertThat(traceDto.representations().getFirst().fragments().getFirst().type())
                .isEqualTo("PASCAL_INTEGER_LITERAL");
    }

    @Test
    @DisplayName("Mapping keeps the display name supplied for a known stage")
    void preservesDisplayNameForKnownStage() {
        // Arrange
        Representation representation = new Representation(
                new RepresentationId("JACK_SOURCE"),
                JackCompilationStages.JACK,
                "Custom Jack name",
                0,
                new TreeContent(List.of()),
                List.of(),
                List.of());

        // Act
        RepresentationDto mappedRepresentation = traceMapper.toDto(representation);

        // Assert
        assertThat(mappedRepresentation.stage()).isEqualTo(JackCompilationStages.JACK);
        assertThat(mappedRepresentation.displayName()).isEqualTo("Custom Jack name");
    }

    @Test
    @DisplayName("Fragment DTO validation rejects a blank type")
    void rejectsBlankFragmentType() {
        // Arrange
        FragmentDto fragmentDto = new FragmentDto("P_1", " ");

        // Act
        Set<ConstraintViolation<FragmentDto>> violations = validator.validate(fragmentDto);

        // Assert
        assertThatViolations(violations).hasExactlyFailures(new ValidationFailure("type", NotBlank.class));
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
                .hasTextRepresentationFieldsWithSyntax(JackCompilationStages.JACK)
                .hasTreeRepresentationFields(JackCompilationStages.AST);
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
                .hasStageTextContaining(JackCompilationStages.JACK, FIXTURE_COMMENT, WINDOWS_LINE_ENDING)
                .hasFragmentTextRanges(JackCompilationStages.JACK, JACK_TARGET, TARGET_TEXT)
                .hasFragmentTextRanges(
                        JackCompilationStages.VM, VM_EXPRESSION, EXPRESSION_OPERANDS_TEXT, EXPRESSION_OPERATOR_TEXT);
    }
}
