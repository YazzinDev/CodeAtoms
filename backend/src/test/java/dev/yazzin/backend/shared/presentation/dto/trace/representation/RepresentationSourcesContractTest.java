package dev.yazzin.backend.shared.presentation.dto.trace.representation;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.representation.*;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeNode;
import dev.yazzin.backend.shared.presentation.dto.trace.CompilationTraceDto;
import dev.yazzin.backend.shared.presentation.mapper.CompilationTraceDtoMapper;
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
    @DisplayName("Two files export separate AST representations in list order")
    void mapsSeparateFileRepresentationsInOrder() {
        // Arrange
        Representation main = classRepresentation("AST_MAIN", "Main");
        Representation helper = classRepresentation("AST_HELPER", "Helper");
        CompilationTrace trace = new CompilationTrace(List.of(main, helper), List.of(), List.of());

        // Act
        CompilationTraceDto dto = mapper.toApiDto(trace);
        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(dto));

        Set<ConstraintViolation<CompilationTraceDto>> violations = validator.validate(dto);

        // Assert
        assertThat(dto.representations())
                .extracting(RepresentationDto::sources)
                .containsExactly(List.of("Main.jack"), List.of("Helper.jack"));

        assertThat(json.path("representations")
                        .valueStream()
                        .map(representation ->
                                representation.path("sources").get(0).asString())
                        .toList())
                .containsExactly("Main.jack", "Helper.jack");
        assertThat(violations).isEmpty();
    }

    /** Builds a class AST with its source filename. */
    private Representation classRepresentation(String representationId, String className) {
        FragmentId rootFragmentId = new FragmentId(representationId + "_CLASS");
        TreeNode root = new TreeNode(rootFragmentId, "Class " + className, List.of());
        Fragment rootFragment = new Fragment(rootFragmentId, AstFragmentType.CLASS_NODE);
        return new Representation(
                new RepresentationId(representationId),
                "AST",
                new TreeContent(root),
                List.of(rootFragment),
                List.of(className + ".jack"));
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
