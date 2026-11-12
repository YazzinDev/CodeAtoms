package dev.yazzin.backend.pascal.presentation.controller;

import static dev.yazzin.backend.assertions.CompilationResponseJsonAssert.assertThatCompilationResponse;
import static dev.yazzin.backend.assertions.CompilationTraceJsonAssert.assertThatTraceJson;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.pascal.presentation.request.PascalCompilationRequest;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticCategory;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourcePosition;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.presentation.dto.compiler.source.CompilationSourceDto;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("Pascal compilation HTTP endpoint")
class PascalCompilationControllerTest {
    private static final String ENDPOINT = "/api/compilations/pascal";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("Compiles Pascal to source, parse tree and Jasmin output")
    void compilesPascalProgram() throws Exception {
        // Arrange
        String source = "program hello;\nbegin\n  writeln('Hello World');\nend.\n";
        PascalCompilationRequest request = pascalRequest("hello.pas", source);
        String expectedJasmin = readLfText("/pascal/stups/test01_hello/test01_hello.j")
                .stripTrailing()
                .replace("\n", System.lineSeparator());

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        JsonNode trace = objectMapper.readTree(response.getContentAsString()).required("trace");
        assertThatTraceJson(trace)
                .hasOnlyTraceFields()
                .hasRepresentationNames("Pascal", "Parse Tree", "Jasmin")
                .hasRepresentationText("Pascal", source)
                .hasRepresentationText("Jasmin", expectedJasmin)
                .hasSingleTreeRoot("Parse Tree", "Program hello");
        assertThat(trace.required("optimizationSteps").isEmpty()).isTrue();
    }

    @Test
    @DisplayName("Reports Pascal lexer errors without a trace")
    void reportsLexicalError() throws Exception {
        // Arrange
        PascalCompilationRequest request = pascalRequest("invalid.pas", "program invalid;\nbegin @ end.");
        CompilerDiagnostic expectedDiagnostic = new CompilerDiagnostic(
                "LEXICAL_ERROR",
                DiagnosticCategory.SYNTAX,
                Optional.of("LEXING"),
                "token recognition error at: '@'",
                Optional.of(new DiagnosticLocation(
                        "invalid.pas", Optional.of(new SourceSpan(23, 23)), Optional.of(new SourcePosition(2, 7)))));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(400);
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expectedDiagnostic);
    }

    @Test
    @DisplayName("Reports Stups semantic errors with their original token position")
    void reportsSemanticError() throws Exception {
        // Arrange
        PascalCompilationRequest request =
                pascalRequest("invalid.pas", "program invalid;\nbegin writeln(missing) end.");
        CompilerDiagnostic expectedDiagnostic = new CompilerDiagnostic(
                "SEMANTIC_ERROR",
                DiagnosticCategory.SEMANTIC,
                Optional.of("SEMANTIC_ANALYSIS"),
                "Variable 'missing' used but not declared.",
                Optional.of(new DiagnosticLocation(
                        "invalid.pas", Optional.of(new SourceSpan(31, 37)), Optional.of(new SourcePosition(2, 15)))));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(422);
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expectedDiagnostic);
    }

    @Test
    @DisplayName("Reports Pascal semantic error ranges after a supplementary character")
    void positionsSemanticErrorsAfterSupplementaryCharacter() throws Exception {
        // Arrange
        String source = "{\uD801\uDC00} program invalid; begin writeln(missing) end.";
        PascalCompilationRequest request = pascalRequest("invalid.pas", source);
        int nameStart = source.indexOf("missing");
        CompilerDiagnostic expectedDiagnostic = new CompilerDiagnostic(
                "SEMANTIC_ERROR",
                DiagnosticCategory.SEMANTIC,
                Optional.of("SEMANTIC_ANALYSIS"),
                "Variable 'missing' used but not declared.",
                Optional.of(new DiagnosticLocation(
                        "invalid.pas",
                        Optional.of(new SourceSpan(nameStart, nameStart + "missing".length() - 1)),
                        Optional.of(new SourcePosition(1, nameStart + 1)))));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(422);
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expectedDiagnostic);
    }

    @Test
    @DisplayName("Reports Pascal parser errors without a trace")
    void reportsSyntaxError() throws Exception {
        // Arrange
        PascalCompilationRequest request = pascalRequest("invalid.pas", "program invalid; begin end");
        CompilerDiagnostic expectedDiagnostic = new CompilerDiagnostic(
                "SYNTAX_ERROR",
                DiagnosticCategory.SYNTAX,
                Optional.of("PARSING"),
                "missing '.' at '<EOF>'",
                Optional.of(new DiagnosticLocation(
                        "invalid.pas", Optional.empty(), Optional.of(new SourcePosition(1, 27)))));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(400);
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expectedDiagnostic);
    }

    @Test
    @DisplayName("Rejects a missing Pascal source with the common diagnostic envelope")
    void rejectsMissingSource() throws Exception {
        // Arrange
        String requestJson = "{}";

        // Act
        MockHttpServletResponse response = mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(requestJson))
                .andReturn()
                .getResponse();

        // Assert
        assertThat(response.getStatus()).isEqualTo(400);
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .hasOnlyDiagnosticCodes("INVALID_REQUEST");
    }

    @Test
    @DisplayName("Documents the separate Pascal and Jack endpoints")
    void documentsBothCompilationEndpoints() throws Exception {
        // Arrange
        String documentationEndpoint = "/v3/api-docs";

        // Act
        MockHttpServletResponse response =
                mockMvc.perform(get(documentationEndpoint)).andReturn().getResponse();

        // Assert
        JsonNode paths = objectMapper.readTree(response.getContentAsString()).required("paths");
        assertThat(paths.has("/api/compilations/jack")).isTrue();
        assertThat(paths.has("/api/compilations/pascal")).isTrue();
        assertThat(paths.required("/api/compilations/pascal")
                        .required("post")
                        .required("responses")
                        .has("200"))
                .isTrue();
    }

    /** Supplies one named program through the same request contract as the endpoint. */
    private PascalCompilationRequest pascalRequest(String sourceFileName, String sourceCode) {
        return new PascalCompilationRequest(new CompilationSourceDto(sourceFileName, sourceCode));
    }

    /** Sends one Pascal compilation request through the configured application. */
    private MockHttpServletResponse submit(PascalCompilationRequest request) throws Exception {
        return mockMvc.perform(post(ENDPOINT)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andReturn()
                .getResponse();
    }
}
