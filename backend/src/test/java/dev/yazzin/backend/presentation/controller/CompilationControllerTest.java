package dev.yazzin.backend.presentation.controller;

import static dev.yazzin.backend.assertions.CompilationResponseJsonAssert.assertThatCompilationResponse;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.application.model.CompilationOutcome.Failure;
import dev.yazzin.backend.application.model.CompilationOutcome.Success;
import dev.yazzin.backend.application.service.CompilationService;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.presentation.dto.compiler.source.CompilationSourceDto;
import dev.yazzin.backend.presentation.mapper.CompilationDiagnosticDtoMapper;
import dev.yazzin.backend.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.presentation.request.CompilationRequest;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceContractFixtures;
import dev.yazzin.backend.support.trace.TraceContractJson;
import java.util.EnumSet;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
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
                        classes = {CompilationTraceDtoMapper.class, CompilationDiagnosticDtoMapper.class}))
@DisplayName("Compilation HTTP contract with controlled application outcomes")
class CompilationControllerTest {
    private static final String ENDPOINT = "/api/compilations";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private CompilationService compilationService;

    @Test
    @DisplayName("Passes all original documents in order to one Application call and wraps its mapped trace")
    void returnsMappedApplicationTrace() throws Exception {
        //Arrange
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = List.of(
                new SourceDocument("Main.jack", "\r\n" + JackSourceTestFactory.assignment() + "\r\n"),
                new SourceDocument("Helper.jack", "class Helper { function int value() { return 7; } }\n"));
        when(compilationService.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class)))
                .thenReturn(new Success(TraceContractFixtures.assignmentTrace()));
        JsonNode expectedTrace =
                TraceContractJson.expectedDocuments(objectMapper).get("assignment.expected.json");

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        assertThat(response.getContentType()).isEqualTo(MediaType.APPLICATION_JSON_VALUE);
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyTrace(expectedTrace);
        verify(compilationService).compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));
        verifyNoMoreInteractions(compilationService);
    }

    @Test
    @DisplayName("Rejects a blank sourceFileName before calling Application")
    void rejectsBlankSourceFileName() throws Exception {
        //Arrange
        CompilationRequest request = CompilationHttpTestFactory.requestWithBlankName();

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_REQUEST", "sourceFileName must not be blank");
        verifyNoInteractions(compilationService);
    }

    @Test
    @DisplayName("Validates sourceCode in the second document before calling Application")
    void rejectsMissingSourceCode() throws Exception {
        //Arrange
        CompilationRequest request = CompilationHttpTestFactory.requestWithoutSource();

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_REQUEST", "sourceCode must not be null");
        verifyNoInteractions(compilationService);
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"sources\":null}", "{\"sources\":[]}", "{\"sources\":[null]}"})
    @DisplayName("Requires a nonempty sources array with nonnull entries")
    void rejectsInvalidSourceCollections(String json) throws Exception {
        //Arrange
        String invalidRequest = json;

        //Act
        MockHttpServletResponse response = mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(invalidRequest))
                .andReturn()
                .getResponse();

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .hasOnlyDiagnosticCodes("INVALID_REQUEST");
        verifyNoInteractions(compilationService);
    }

    @Test
    @DisplayName("Rejects duplicate document names even when their source texts differ")
    void rejectsAmbiguousSourceFileNames() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(
                new CompilationSourceDto("Main.jack", "class Main {}"),
                new CompilationSourceDto("Main.jack", "class Other {}")));

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_REQUEST", "sourceFileName must be unique within sources");
        verifyNoInteractions(compilationService);
    }

    @Test
    @DisplayName("Rejects malformed JSON with a stable diagnostic and no Application call")
    void rejectsMalformedJson() throws Exception {
        //Arrange
        String malformedJson = "{\"sourceFileName\":";

        //Act
        MockHttpServletResponse response = mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(malformedJson))
                .andReturn()
                .getResponse();

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INVALID_REQUEST", "Request body must be valid compilation JSON.");
        verifyNoInteractions(compilationService);
    }

    @Test
    @DisplayName("Maps a lexical failure to HTTP 400 with its original source range")
    void returnsLexicalDiagnostic() throws Exception {
        //Arrange
        CompilationRequest request = CompilationHttpTestFactory.lexicalErrorRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        Failure failure = CompilationHttpTestFactory.lexicalFailure();
        when(compilationService.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class)))
                .thenReturn(failure);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(failure.diagnostics().getFirst());
        verify(compilationService).compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));
    }

    @Test
    @DisplayName("Maps a parser diagnostic without swapping its range bounds or line and column")
    void preservesSyntaxDiagnosticCoordinates() throws Exception {
        //Arrange
        CompilationRequest request = CompilationHttpTestFactory.syntaxErrorRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        Failure failure = CompilationHttpTestFactory.syntaxFailure();
        when(compilationService.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class)))
                .thenReturn(failure);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(failure.diagnostics().getFirst());
        verify(compilationService).compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));
    }

    @Test
    @DisplayName("Passes empty source to Application and preserves an EOF diagnostic without a range")
    void returnsEofDiagnosticForEmptySource() throws Exception {
        //Arrange
        CompilationRequest request = CompilationHttpTestFactory.emptySourceRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        Failure failure = CompilationHttpTestFactory.emptySourceFailure();
        when(compilationService.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class)))
                .thenReturn(failure);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(failure.diagnostics().getFirst());
        verify(compilationService).compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));
    }

    @Test
    @DisplayName("Unexpected failures return HTTP 500 without exception details or a trace")
    void hidesInternalFailureDetails() throws Exception {
        //Arrange
        CompilationRequest request = CompilationHttpTestFactory.validRequest();
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        when(compilationService.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class)))
                .thenThrow(new IllegalStateException("Internal implementation detail"));

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlyUnlocatedDiagnostic("INTERNAL_ERROR", "Compilation failed unexpectedly.");
        verify(compilationService).compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));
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
