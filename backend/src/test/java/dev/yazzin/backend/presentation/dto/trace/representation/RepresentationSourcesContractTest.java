package dev.yazzin.backend.presentation.dto.trace.representation;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.presentation.dto.trace.CompilationTraceDto;
import dev.yazzin.backend.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.trace.TraceDtoTestFactory;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@DisplayName("Per-file and shared representation filenames in the frontend JSON contract")
class RepresentationSourcesContractTest {
    @Autowired
    private CompilationTraceDtoMapper mapper;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private Validator validator;

    @Test
    @DisplayName("Two files can export AST representations at the same sequence without merging")
    void mapsSeparateFilesAtSameStage() {
        // Arrange
        TreeContent emptyTree = new TreeContent(List.of());
        Representation main = new Representation(
                new RepresentationId("AST_MAIN"),
                JackCompilationStages.AST,
                "AST",
                1,
                emptyTree,
                List.of(),
                List.of("Main.jack"));
        Representation helper = new Representation(
                new RepresentationId("AST_HELPER"),
                JackCompilationStages.AST,
                "AST",
                1,
                emptyTree,
                List.of(),
                List.of("Helper.jack"));
        CompilationTrace trace = new CompilationTrace(List.of(main, helper), List.of(), List.of());

        // Act
        CompilationTraceDto dto = mapper.toDto(trace);
        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(dto));

        Set<ConstraintViolation<CompilationTraceDto>> violations = validator.validate(dto);

        // Assert
        assertThat(dto.representations())
                .extracting(RepresentationDto::sources)
                .containsExactly(List.of("Main.jack"), List.of("Helper.jack"));
        assertThat(dto.representations())
                .extracting(RepresentationDto::sequenceNumber)
                .containsExactly(1, 1);
        assertThat(json.path("representations")
                        .valueStream()
                        .map(representation ->
                                representation.path("sources").get(0).asString())
                        .toList())
                .containsExactly("Main.jack", "Helper.jack");
        assertThat(violations).isEmpty();
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"Main.jack", " Main.jack "})
    @DisplayName("Source lists are serialized and names are preserved exactly")
    void serializesSources(String sourceFile) {
        // Arrange
        List<String> sources = sourceFile == null ? List.of() : List.of(sourceFile);
        RepresentationDto representation = TraceDtoTestFactory.representationWithSources(sources);

        // Act
        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(representation));

        Set<ConstraintViolation<RepresentationDto>> violations = validator.validate(representation);

        // Assert
        assertThat(violations).isEmpty();
        assertThat(json.path("sources").valueStream().map(JsonNode::asString).toList())
                .isEqualTo(sources);
    }

    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t", "\r\n"})
    @DisplayName("DTO validation rejects blank filenames when supplied")
    void rejectsBlankSourceFile(String sourceFile) {
        // Arrange
        RepresentationDto representation = TraceDtoTestFactory.representationWithSources(List.of(sourceFile));

        // Act
        Set<ConstraintViolation<RepresentationDto>> violations = validator.validate(representation);

        // Assert
        assertThat(violations).singleElement().satisfies(violation -> {
            assertThat(violation.getPropertyPath().toString()).startsWith("sources");
            assertThat(violation.getInvalidValue()).isEqualTo(sourceFile);
        });
    }
}
