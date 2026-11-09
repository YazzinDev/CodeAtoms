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
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EmptySource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@DisplayName("Per-file and shared representation filenames in the frontend JSON contract")
class RepresentationSourceFileContractTest {
    @Autowired
    private CompilationTraceDtoMapper mapper;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private Validator validator;

    @ParameterizedTest
    @CsvSource({
        "JACK, Jack",
        "AST, AST",
        "OPTIMIZED_AST, Optimized AST",
        "OPTIMIZED_JACK, Optimized Jack",
        "VM, VM",
        "HACK, Hack",
        "BINARY, Binary",
        "PASCAL_SOURCE, PASCAL_SOURCE"
    })
    @DisplayName("Representation names are readable while stage identifiers stay unchanged")
    void mapsStageDisplayName(String stage, String expectedDisplayName) {
        Representation representation = new Representation(
                new RepresentationId("test"), stage, 0, new TreeContent(List.of()), List.of(), Optional.empty());

        RepresentationDto mappedRepresentation = mapper.toDto(representation);

        assertThat(mappedRepresentation.stage()).isEqualTo(stage);
        assertThat(mappedRepresentation.displayName()).isEqualTo(expectedDisplayName);
    }

    @Test
    @DisplayName("Two files can export AST representations at the same sequence without merging")
    void mapsSeparateFilesAtSameStage() {
        // Arrange
        TreeContent emptyTree = new TreeContent(List.of());
        Representation main = new Representation(
                new RepresentationId("AST_MAIN"),
                JackCompilationStages.AST,
                1,
                emptyTree,
                List.of(),
                Optional.of("Main.jack"));
        Representation helper = new Representation(
                new RepresentationId("AST_HELPER"),
                JackCompilationStages.AST,
                1,
                emptyTree,
                List.of(),
                Optional.of("Helper.jack"));
        CompilationTrace trace = new CompilationTrace(List.of(main, helper), List.of(), List.of());

        // Act
        CompilationTraceDto dto = mapper.toDto(trace);
        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(dto));

        Set<ConstraintViolation<CompilationTraceDto>> violations = validator.validate(dto);

        // Assert
        assertThat(dto.representations())
                .extracting(RepresentationDto::sourceFile)
                .containsExactly("Main.jack", "Helper.jack");
        assertThat(dto.representations())
                .extracting(RepresentationDto::sequenceNumber)
                .containsExactly(1, 1);
        assertThat(json.path("representations")
                        .valueStream()
                        .map(representation -> representation.path("sourceFile").asString())
                        .toList())
                .containsExactly("Main.jack", "Helper.jack");
        assertThat(violations).isEmpty();
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"Main.jack", " Main.jack "})
    @DisplayName("Absent filenames are omitted and present filenames are preserved exactly")
    void serializesOptionalSourceFile(String sourceFile) {
        // Arrange
        RepresentationDto representation = TraceDtoTestFactory.representationWithSourceFile(sourceFile);

        // Act
        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(representation));

        Set<ConstraintViolation<RepresentationDto>> violations = validator.validate(representation);

        // Assert
        assertThat(violations).isEmpty();
        if (sourceFile == null) {
            assertThat(json.has("sourceFile")).isFalse();
        } else {
            assertThat(json.path("sourceFile").asString()).isEqualTo(sourceFile);
        }
    }

    @ParameterizedTest
    @EmptySource
    @ValueSource(strings = {" ", "\t", "\r\n"})
    @DisplayName("DTO validation rejects blank filenames when supplied")
    void rejectsBlankSourceFile(String sourceFile) {
        // Arrange
        RepresentationDto representation = TraceDtoTestFactory.representationWithSourceFile(sourceFile);

        // Act
        Set<ConstraintViolation<RepresentationDto>> violations = validator.validate(representation);

        // Assert
        assertThat(violations).singleElement().satisfies(violation -> {
            assertThat(violation.getPropertyPath().toString()).isEqualTo("sourceFile");
            assertThat(violation.getInvalidValue()).isEqualTo(sourceFile);
        });
    }
}
