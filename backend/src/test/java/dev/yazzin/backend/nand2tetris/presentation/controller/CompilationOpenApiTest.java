package dev.yazzin.backend.nand2tetris.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.nand2tetris.application.service.CompilationService;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.presentation.request.CompilationRequest;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.presentation.dto.compiler.source.CompilationSourceDto;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("Compilation OpenAPI documentation")
class CompilationOpenApiTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoSpyBean
    private CompilationService compilationService;

    @Test
    @DisplayName("GET /v3/api-docs describes compilation fields, optimization rules and text or tree content")
    void documentsCompilationContract() throws Exception {
        // Arrange
        String documentationEndpoint = "/v3/api-docs";

        // Act
        MockHttpServletResponse documentation =
                mockMvc.perform(get(documentationEndpoint)).andReturn().getResponse();
        JsonNode openApi = objectMapper.readTree(documentation.getContentAsString());
        JsonNode schemas = openApi.path("components").path("schemas");
        JsonNode sourceProperties = schemas.path("CompilationSourceDto").path("properties");
        String fileName =
                sourceProperties.path("sourceFileName").path("example").asString();
        String sourceCode = sourceProperties.path("sourceCode").path("example").asString();

        // Assert
        assertThat(documentation.getStatus()).isEqualTo(200);
        assertThat(openApi.path("paths")
                        .path("/api/compilations/jack")
                        .path("post")
                        .path("tags")
                        .get(0)
                        .asString())
                .isEqualTo("Compilation");
        assertThat(fileName).isEqualTo("Main.jack");
        assertThat(sourceCode).isEqualTo("class Main { function int test() { return 0; } }");
        assertThat(schemas.path("RepresentationContentDto").path("oneOf").toString())
                .contains("TextContentDto", "TreeContentDto");
        assertThat(schemas.path("OptimizationStepDto")
                        .path("properties")
                        .path("rule")
                        .path("enum")
                        .valueStream()
                        .map(JsonNode::asString)
                        .toList())
                .containsExactlyInAnyOrderElementsOf(
                        Arrays.stream(OptimizationRule.values()).map(Enum::name).toList());
        assertThat(schemas.path("CompilationRequest")
                        .path("properties")
                        .path("enabledOptimizationRules")
                        .path("items")
                        .path("enum")
                        .valueStream()
                        .map(JsonNode::asString)
                        .toList())
                .containsExactlyInAnyOrderElementsOf(
                        Arrays.stream(OptimizationRule.values()).map(Enum::name).toList());
        assertThat(schemas.path("TextRangeDto")
                        .path("properties")
                        .path("endOffset")
                        .path("description")
                        .asString())
                .contains("Inclusive", "UTF-16");
    }

    @Test
    @DisplayName("The JACK source example in GET /v3/api-docs compiles through POST /api/compilations/jack")
    void compilesDocumentedSourceExample() throws Exception {
        // Arrange
        JsonNode sourceProperties = readOpenApi()
                .path("components")
                .path("schemas")
                .path("CompilationSourceDto")
                .path("properties");
        CompilationRequest request = new CompilationRequest(
                List.of(new CompilationSourceDto(
                        sourceProperties.path("sourceFileName").path("example").asString(),
                        sourceProperties.path("sourceCode").path("example").asString())),
                null,
                null);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
    }

    @ParameterizedTest(name = "POST /api/compilations/jack matches its documented {0} response with HTTP {2}")
    @MethodSource("documentedResponseCases")
    @DisplayName("POST /api/compilations/jack returns the response body documented for each success or failure case")
    void documentedResponsesMatchCompilerResults(String exampleName, String sourceCode, int expectedStatus)
            throws Exception {
        // Arrange
        JsonNode example = readOpenApi()
                .path("paths")
                .path("/api/compilations/jack")
                .path("post")
                .path("responses")
                .path(String.valueOf(expectedStatus))
                .path("content")
                .path("application/json")
                .path("examples")
                .path(exampleName)
                .path("value");
        CompilationRequest request =
                new CompilationRequest(List.of(new CompilationSourceDto("Main.jack", sourceCode)), null, null);
        if (expectedStatus == 500) {
            doThrow(new IllegalStateException("Test failure"))
                    .when(compilationService)
                    .compile(
                            List.of(new SourceDocument("Main.jack", sourceCode)),
                            EnumSet.allOf(OptimizationRule.class),
                            List.of());
        }

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(expectedStatus);
        assertThat(objectMapper.readTree(response.getContentAsString())).isEqualTo(example);
    }

    /** Each case binds one documented example to the source and status that produce it. */
    private static Stream<Arguments> documentedResponseCases() {
        return Stream.of(
                Arguments.of("Empty class", "class Main {}", 200),
                Arguments.of("Syntax error", "class Main {", 400),
                Arguments.of("Semantic error", "class Main { function void test() { let x = 1; return; } }", 422),
                Arguments.of("Unexpected failure", "class Internal {}", 500));
    }

    /** Reads the generated document as a fixture for tests of the advertised examples. */
    private JsonNode readOpenApi() throws Exception {
        return objectMapper.readTree(
                mockMvc.perform(get("/v3/api-docs")).andReturn().getResponse().getContentAsString());
    }

    /** Serializes valid request objects with the configured mapper before MVC dispatch. */
    private MockHttpServletResponse submit(CompilationRequest request) throws Exception {
        return mockMvc.perform(post("/api/compilations/jack")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andReturn()
                .getResponse();
    }
}
