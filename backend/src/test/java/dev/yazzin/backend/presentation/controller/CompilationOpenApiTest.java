package dev.yazzin.backend.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.application.service.CompilationService;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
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
    @DisplayName("Documents a compilable request example and both representation content shapes")
    void documentsCompilableRequestAndContentShapes() throws Exception {
        //Arrange
        MockHttpServletResponse documentation =
                mockMvc.perform(get("/v3/api-docs")).andReturn().getResponse();
        assertThat(documentation.getStatus()).isEqualTo(200);
        JsonNode openApi = objectMapper.readTree(documentation.getContentAsString());
        JsonNode schemas = openApi.path("components").path("schemas");
        JsonNode sourceProperties = schemas.path("CompilationSourceDto").path("properties");
        String fileName =
                sourceProperties.path("sourceFileName").path("example").asString();
        String sourceCode = sourceProperties.path("sourceCode").path("example").asString();
        String request = objectMapper.writeValueAsString(
                Map.of("sources", List.of(Map.of("sourceFileName", fileName, "sourceCode", sourceCode))));

        //Act
        MockHttpServletResponse response = mockMvc.perform(post("/api/compilations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andReturn()
                .getResponse();

        //Assert
        assertThat(openApi.path("paths")
                        .path("/api/compilations")
                        .path("post")
                        .path("tags")
                        .get(0)
                        .asString())
                .isEqualTo("Compilation");
        assertThat(fileName).isEqualTo("Main.jack");
        assertThat(sourceCode).isEqualTo("class Main { function int test() { return 0; } }");
        assertThat(response.getStatus()).isEqualTo(200);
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
    @DisplayName("Documents complete success and error responses produced by the endpoint")
    void documentedResponsesMatchCompilerResults() throws Exception {
        //Arrange
        MockHttpServletResponse documentation =
                mockMvc.perform(get("/v3/api-docs")).andReturn().getResponse();
        JsonNode responses = objectMapper
                .readTree(documentation.getContentAsString())
                .path("paths")
                .path("/api/compilations")
                .path("post")
                .path("responses");
        Map<String, String> sources = Map.of(
                "Empty class", "class Main {}",
                "Syntax error", "class Main {",
                "Semantic error", "class Main { function void test() { let x = 1; return; } }",
                "Unexpected failure", "class Internal {}");
        Map<String, Integer> statuses =
                Map.of("Empty class", 200, "Syntax error", 400, "Semantic error", 422, "Unexpected failure", 500);
        doThrow(new IllegalStateException("Test failure"))
                .when(compilationService)
                .compile(
                        List.of(new SourceDocument("Main.jack", "class Internal {}")),
                        List.of(),
                        EnumSet.allOf(OptimizationRule.class));

        //Act
        for (Map.Entry<String, String> entry : sources.entrySet()) {
            String request = objectMapper.writeValueAsString(
                    Map.of("sources", List.of(Map.of("sourceFileName", "Main.jack", "sourceCode", entry.getValue()))));
            MockHttpServletResponse response = mockMvc.perform(post("/api/compilations")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(request))
                    .andReturn()
                    .getResponse();
            int status = statuses.get(entry.getKey());
            JsonNode example = responses
                    .path(String.valueOf(status))
                    .path("content")
                    .path("application/json")
                    .path("examples")
                    .path(entry.getKey())
                    .path("value");

            //Assert
            assertThat(response.getStatus()).isEqualTo(status);
            assertThat(example).isEqualTo(objectMapper.readTree(response.getContentAsString()));
        }
    }
}
