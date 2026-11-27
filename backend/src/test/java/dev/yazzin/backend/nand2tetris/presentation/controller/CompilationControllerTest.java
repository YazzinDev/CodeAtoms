package dev.yazzin.backend.nand2tetris.presentation.controller;

import static dev.yazzin.backend.assertions.CompilationResponseJsonAssert.assertThatCompilationResponse;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.nand2tetris.application.service.CompilationService;
import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.presentation.error.Nand2TetrisExceptionResponseMapper;
import dev.yazzin.backend.nand2tetris.presentation.request.CompilationRequest;
import dev.yazzin.backend.shared.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.shared.application.model.CompilationOutcome.Success;
import dev.yazzin.backend.shared.application.model.CompilationWarning;
import dev.yazzin.backend.shared.domain.model.diagnostic.CompilerDiagnostic;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticCategory;
import dev.yazzin.backend.shared.domain.model.diagnostic.DiagnosticLocation;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.presentation.error.CompilationErrorResponseMapper;
import dev.yazzin.backend.shared.presentation.mapper.CompilationDiagnosticDtoMapper;
import dev.yazzin.backend.shared.presentation.mapper.CompilationOutcomeResponseMapper;
import dev.yazzin.backend.shared.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceContractFixtures;
import dev.yazzin.backend.support.trace.TraceContractJson;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan.Filter;
import org.springframework.context.annotation.FilterType;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

// MVC slices exclude ordinary components. Include the real mapper beans by their public contracts.
@WebMvcTest(
        controllers = CompilationController.class,
        includeFilters =
                @Filter(
                        type = FilterType.ASSIGNABLE_TYPE,
                        classes = {
                            CompilationTraceDtoMapper.class,
                            CompilationDiagnosticDtoMapper.class,
                            CompilationOutcomeResponseMapper.class,
                            CompilationErrorResponseMapper.class,
                            Nand2TetrisExceptionResponseMapper.class
                        }))
@DisplayName("Compilation HTTP contract with controlled application outcomes")
class CompilationControllerTest {
    private static final String REQUEST_FIXTURES = "/http-contract/compilation-requests/";
    private static final String ENDPOINT = "/api/compilations/jack";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private CompilationService compilationService;

    @Test
    @DisplayName("Passes all original documents in order to one Application call and wraps its mapped trace")
    void returnsMappedApplicationTrace() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = List.of(
                new SourceDocument("Main.jack", "\r\n" + JackSourceTestFactory.assignment() + "\r\n"),
                new SourceDocument("Helper.jack", "class Helper { function int value() { return 7; } }\n"));
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenReturn(new Success(TraceContractFixtures.assignmentTrace(), List.of()));
        JsonNode expectedTrace =
                TraceContractJson.expectedDocuments(objectMapper).get("assignment.expected.json");

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.getContentType()).isEqualTo(MediaType.APPLICATION_JSON_VALUE);
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsTraceWithoutWarnings(expectedTrace);
        verify(compilationService).compile(sources, EnumSet.allOf(OptimizationRule.class), List.of());
        verifyNoMoreInteractions(compilationService);
    }

    @Test
    @DisplayName("Returns compilation warnings alongside the trace")
    void returnsTraceWithWarning() throws Exception {
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        CompilationWarning warning = new CompilationWarning("HACK_ROM_LIMIT_EXCEEDED", "Binary output is unavailable.");
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenReturn(new Success(TraceContractFixtures.assignmentTrace(), List.of(warning)));

        MockHttpServletResponse response = submit(request);

        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        JsonNode body = objectMapper.readTree(response.getContentAsString());
        assertThat(body.has("trace")).isTrue();
        assertThat(body.required("warnings").get(0).required("code").asString()).isEqualTo(warning.code());
        assertThat(body.required("warnings").get(0).required("message").asString())
                .isEqualTo(warning.message());
    }

    @Test
    @DisplayName("Rejects a blank sourceFileName before calling Application")
    void rejectsBlankSourceFileName() throws Exception {
        // Arrange
        String requestJson = readLfText(REQUEST_FIXTURES + "source-fields/blank-name.json");

        // Act
        MockHttpServletResponse response = submitJson(requestJson);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_REQUEST", "sourceFileName must not be blank");
        verifyNoInteractions(compilationService);
    }

    @ParameterizedTest
    @ValueSource(strings = {"missing-source-code", "null-source-code"})
    @DisplayName("POST /api/compilations/jack rejects absent or null sourceCode in the second document")
    void rejectsMissingSourceCode(String scenario) throws Exception {
        // Arrange
        String requestJson = readLfText(REQUEST_FIXTURES + "source-fields/" + scenario + ".json");

        // Act
        MockHttpServletResponse response = submitJson(requestJson);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_REQUEST", "sourceCode must not be null");
        verifyNoInteractions(compilationService);
    }

    @ParameterizedTest
    @ValueSource(strings = {"missing-sources", "null-sources", "empty-sources", "null-source-entry"})
    @DisplayName("Requires a nonempty sources array with nonnull entries")
    void rejectsInvalidSourceCollections(String scenario) throws Exception {
        // Arrange
        String invalidRequest = readLfText(REQUEST_FIXTURES + "invalid/" + scenario + ".json");

        // Act
        MockHttpServletResponse response = mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(invalidRequest))
                .andReturn()
                .getResponse();

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .hasOnlyDiagnosticCodes("INVALID_REQUEST");
        verifyNoInteractions(compilationService);
    }

    @Test
    @DisplayName("Rejects duplicate document names even when their source texts differ")
    void rejectsAmbiguousSourceFileNames() throws Exception {
        // Arrange
        String requestJson = readLfText(REQUEST_FIXTURES + "source-fields/duplicate-names.json");

        // Act
        MockHttpServletResponse response = submitJson(requestJson);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_REQUEST", "sourceFileName must be unique within sources");
        verifyNoInteractions(compilationService);
    }

    @Test
    @DisplayName("Rejects malformed JSON with a stable diagnostic and no Application call")
    void rejectsMalformedJson() throws Exception {
        // Arrange
        String malformedJson = readLfText(REQUEST_FIXTURES + "syntax/malformed.txt");

        // Act
        MockHttpServletResponse response = mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(malformedJson))
                .andReturn()
                .getResponse();

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_REQUEST", "Request body must be valid compilation JSON.");
        verifyNoInteractions(compilationService);
    }

    @Test
    @DisplayName("Maps a lexical failure to HTTP 400 with its original source range")
    void returnsLexicalDiagnostic() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.lexicalErrorRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        Failure failure = CompilationHttpTestFactory.lexicalFailure();
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenReturn(failure);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(failure.diagnostics().getFirst());
        verify(compilationService).compile(sources, EnumSet.allOf(OptimizationRule.class), List.of());
    }

    @Test
    @DisplayName("Maps a parser diagnostic without swapping its range bounds or line and column")
    void preservesSyntaxDiagnosticCoordinates() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.syntaxErrorRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        Failure failure = CompilationHttpTestFactory.syntaxFailure();
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenReturn(failure);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(failure.diagnostics().getFirst());
        verify(compilationService).compile(sources, EnumSet.allOf(OptimizationRule.class), List.of());
    }

    @Test
    @DisplayName("Passes empty source to Application and preserves an EOF diagnostic without a range")
    void returnsEofDiagnosticForEmptySource() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.emptySourceRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        Failure failure = CompilationHttpTestFactory.emptySourceFailure();
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenReturn(failure);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(failure.diagnostics().getFirst());
        verify(compilationService).compile(sources, EnumSet.allOf(OptimizationRule.class), List.of());
    }

    @Test
    @DisplayName("A compiler-defined semantic phase returns HTTP 422 without invented source coordinates")
    void returnsUnlocatedSemanticDiagnostic() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        CompilerDiagnostic diagnostic = new CompilerDiagnostic(
                "UNKNOWN_SYMBOL",
                DiagnosticCategory.SEMANTIC,
                Optional.of("NAME_RESOLUTION"),
                "Unknown symbol",
                Optional.empty());
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenReturn(new Failure(List.of(diagnostic)));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT.value());
        JsonNode responseDiagnostic = objectMapper
                .readTree(response.getContentAsString())
                .required("diagnostics")
                .get(0);
        assertThat(responseDiagnostic.propertyNames()).containsExactlyInAnyOrder("code", "phase", "message");
        assertThat(responseDiagnostic.required("code").asString()).isEqualTo("UNKNOWN_SYMBOL");
        assertThat(responseDiagnostic.required("phase").asString()).isEqualTo("NAME_RESOLUTION");
        assertThat(responseDiagnostic.required("message").asString()).isEqualTo("Unknown symbol");
    }

    @Test
    @DisplayName("A diagnostic without a phase or location omits both from the response")
    void returnsDiagnosticWithoutPhaseOrLocation() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        CompilerDiagnostic diagnostic = new CompilerDiagnostic(
                "INVALID_PROGRAM", DiagnosticCategory.SYNTAX, Optional.empty(), "Invalid program", Optional.empty());
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenReturn(new Failure(List.of(diagnostic)));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_PROGRAM", "Invalid program");
    }

    @Test
    @DisplayName("A diagnostic with only a source name omits unavailable coordinates")
    void returnsDiagnosticWithSourceNameOnly() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        CompilerDiagnostic diagnostic = new CompilerDiagnostic(
                "INVALID_PROGRAM",
                DiagnosticCategory.SYNTAX,
                Optional.empty(),
                "Invalid program",
                Optional.of(new DiagnosticLocation("Main.jack", Optional.empty(), Optional.empty())));
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenReturn(new Failure(List.of(diagnostic)));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        JsonNode responseDiagnostic = objectMapper
                .readTree(response.getContentAsString())
                .required("diagnostics")
                .get(0);
        assertThat(responseDiagnostic.propertyNames()).containsExactlyInAnyOrder("code", "message", "sourceFileName");
        assertThat(responseDiagnostic.required("sourceFileName").asString()).isEqualTo("Main.jack");
    }

    @Test
    @DisplayName("Unexpected failures return HTTP 500 without exception details or a trace")
    void hidesInternalFailureDetails() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenThrow(new IllegalStateException("Internal implementation detail"));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INTERNAL_ERROR", "Compilation failed unexpectedly.");
        verify(compilationService).compile(sources, EnumSet.allOf(OptimizationRule.class), List.of());
    }

    @Test
    @DisplayName("A wrapped Hack assembly exception keeps its compiler diagnostic")
    void reportsWrappedHackAssemblyException() throws Exception {
        // Arrange
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        when(compilationService.compile(sources, EnumSet.allOf(OptimizationRule.class), List.of()))
                .thenThrow(new IllegalStateException(new HackAssemblyException("Duplicate Hack label END.")));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_HACK_PROGRAM", "Duplicate Hack label END.");
    }

    @ParameterizedTest(name = "POST /api/compilations/jack interprets {0} according to the JSON request contract")
    @MethodSource("validRuleContracts")
    @DisplayName("POST /api/compilations/jack preserves omitted, null, empty and selected optimization rules")
    void acceptsIndependentJsonContract(String fixtureName, Set<OptimizationRule> expectedRules) throws Exception {
        // Arrange
        String requestJson = readLfText(REQUEST_FIXTURES + "valid/" + fixtureName + ".json");
        List<SourceDocument> expectedSources = List.of(new SourceDocument("Example.jack", "class Example {}"));
        when(compilationService.compile(expectedSources, expectedRules, List.of()))
                .thenReturn(new Success(TraceContractFixtures.assignmentTrace(), List.of()));

        // Act
        MockHttpServletResponse response = submitJson(requestJson);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        verify(compilationService).compile(expectedSources, expectedRules, List.of());
        verifyNoMoreInteractions(compilationService);
    }

    /** Independent JSON cases retain field omission and explicit null before DTO normalization. */
    private static Stream<Arguments> validRuleContracts() {
        return Stream.of(
                Arguments.of("omitted-rules", EnumSet.allOf(OptimizationRule.class)),
                Arguments.of("null-rules", EnumSet.allOf(OptimizationRule.class)),
                Arguments.of("no-rules", Set.of()),
                Arguments.of("constant-folding", Set.of(OptimizationRule.CONSTANT_FOLDING)));
    }

    @Test
    @DisplayName(
            "POST /api/compilations/jack rejects an unknown optimization rule with HTTP 400 before calling Application")
    void rejectsUnknownOptimizationRule() throws Exception {
        // Arrange
        String requestJson = readLfText(REQUEST_FIXTURES + "invalid/unknown-optimization-rule.json");

        // Act
        MockHttpServletResponse response = submitJson(requestJson);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .hasOnlyDiagnosticCodes("INVALID_REQUEST");
        verifyNoInteractions(compilationService);
    }

    /** Sends fixture bytes without DTO construction so wire-format mistakes remain observable. */
    private MockHttpServletResponse submitJson(String requestJson) throws Exception {
        return mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(requestJson))
                .andReturn()
                .getResponse();
    }

    /**
     * Uses actual request serialization and MVC dispatch so binding and validation remain exercised.
     */
    private MockHttpServletResponse submit(CompilationRequest request) throws Exception {
        return mockMvc.perform(post(ENDPOINT)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andReturn()
                .getResponse();
    }
}
