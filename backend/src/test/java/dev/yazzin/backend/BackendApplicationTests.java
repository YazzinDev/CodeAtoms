package dev.yazzin.backend;

import static dev.yazzin.backend.assertions.CompilationResponseJsonAssert.assertThatCompilationResponse;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.application.service.CompilationService;
import dev.yazzin.backend.domain.model.compiler.JackAstCompilationResult;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationDiagnostic;
import dev.yazzin.backend.domain.model.compiler.diagnostic.CompilationPhase;
import dev.yazzin.backend.domain.model.compiler.diagnostic.DiagnosticCode;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.source.SourceSpan;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.compiler.vm.VmProgram;
import dev.yazzin.backend.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.domain.service.vm.VmCompilerService;
import dev.yazzin.backend.domain.service.vm.VmProgramAssemblyService;
import dev.yazzin.backend.presentation.dto.compiler.source.CompilationSourceDto;
import dev.yazzin.backend.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.presentation.request.CompilationRequest;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("Configured backend startup and real compilation request flow")
class BackendApplicationTests {
    private static final String ENDPOINT = "/api/compilations";

    @Autowired
    private ConfigurableApplicationContext applicationContext;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JackCompilerService compilerService;

    @Autowired
    private VmCompilerService vmCompiler;

    @Autowired
    private VmProgramAssemblyService vmProgramAssembly;

    @Autowired
    private CompilationService compilationService;

    @Autowired
    private CompilationTraceDtoMapper traceMapper;

    @ParameterizedTest
    @ValueSource(strings = {"[]", "[\"CONSTANT_FOLDING\"]", "[\"CONSTANT_PROPAGATION\"]"})
    @DisplayName("HTTP rule selection produces only enabled events and still reaches binary")
    void compilesWithSelectedRules(String ruleSelection) throws Exception {
        //Arrange
        String requestJson = """
                {"sources":[{"sourceFileName":"Example.jack","sourceCode":"class Example { function int value() { var int x; let x = 2 + 3; return x; } }"}],"enabledOptimizationRules":%s}
                """.formatted(ruleSelection);

        //Act
        MockHttpServletResponse response = mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(requestJson))
                .andReturn()
                .getResponse();

        //Assert
        assertThat(response.getStatus()).isEqualTo(200);
        JsonNode trace = objectMapper.readTree(response.getContentAsString()).get("trace");
        assertThat(trace.get("representations"))
                .anySatisfy(representation ->
                        assertThat(representation.get("stage").asText()).isEqualTo("BINARY"));
        JsonNode steps = trace.get("optimizationSteps");
        if (ruleSelection.equals("[]")) {
            assertThat(steps).isEmpty();
        } else {
            assertThat(steps)
                    .isNotEmpty()
                    .allSatisfy(step ->
                            assertThat(ruleSelection).contains(step.get("rule").asText()));
        }
    }

    @Test
    @DisplayName("Unknown optimization rule names are rejected as invalid requests")
    void rejectsUnknownOptimizationRule() throws Exception {
        //Arrange
        String requestJson = """
                {"sources":[{"sourceFileName":"Example.jack","sourceCode":"class Example {}"}],"enabledOptimizationRules":["UNKNOWN"]}
                """;

        //Act
        MockHttpServletResponse response = mockMvc.perform(
                        post(ENDPOINT).contentType(MediaType.APPLICATION_JSON).content(requestJson))
                .andReturn()
                .getResponse();

        //Assert
        assertThat(response.getStatus()).isEqualTo(400);
    }

    @Test
    @DisplayName("Config supplies the bundled OS alongside independently compiled project modules")
    void configuredOsPackageIsAvailable() {
        //Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack", JackSourceTestFactory.httpCompilationSource("general", "EmptyMain.jack"));
        JackAstCompilationResult.Success compilation =
                (JackAstCompilationResult.Success) compilerService.compile(List.of(source), CompilationObserver.NONE);

        //Act
        List<RenderedVmModule> modules =
                vmCompiler.compile(compilation.classes(), CompilationObserver.NONE).modules().stream()
                        .filter(module -> module.module().moduleName().equals("Main"))
                        .toList();
        VmProgram program = vmProgramAssembly.assembleVmProgram(modules);

        //Assert
        assertThat(program.projectModules()).containsExactlyElementsOf(modules);
        assertThat(program.libraryModules())
                .extracting(module -> module.module().moduleName())
                .containsExactly("Array", "Keyboard", "Math", "Memory", "Output", "Screen", "String", "Sys");
    }

    @Test
    @DisplayName("Config exposes separate JACK and VM stages independently of the trace HTTP contract")
    void configuredCompilerProducesNamedVmOutput() {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();

        //Act
        JackAstCompilationResult result = compilerService.compile(sources, CompilationObserver.NONE);

        JackAstCompilationResult.Success success = (JackAstCompilationResult.Success) result;
        List<RenderedVmModule> modules =
                vmCompiler.compile(success.classes(), CompilationObserver.NONE).modules();

        //Assert
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        assertThat(modules).extracting(module -> module.module().moduleName()).containsExactly("Main", "Helper");
        assertThat(modules)
                .extracting(RenderedVmModule::text)
                .containsExactly(
                        "function Main.compute 0\ncall Helper.value 0\nreturn",
                        "function Helper.value 0\npush constant 2\npush constant 3\nadd\nreturn");
    }

    @Test
    @DisplayName("Loops, OS calls and returns in both branches reach the valid-program HTTP path")
    void acceptsControlFlowAndLibraryCalls() throws Exception {
        //Arrange
        String source = JackSourceTestFactory.httpCompilationSource("general", "ControlFlow.jack");
        CompilationRequest request = new CompilationRequest(List.of(new CompilationSourceDto("Main.jack", source)));

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        assertSuccessfulTrace(request, response);
    }

    @Test
    @DisplayName("A missing return path produces HTTP 422 at the subroutine declaration")
    void reportsMissingReturnPath() throws Exception {
        //Arrange
        String source = JackSourceTestFactory.httpCompilationSource("diagnostics", "MissingReturn.jack");
        CompilationRequest request = new CompilationRequest(List.of(new CompilationSourceDto("Main.jack", source)));
        CompilationDiagnostic expected = new CompilationDiagnostic(
                DiagnosticCode.MISSING_RETURN,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Subroutine can reach its end without returning.",
                "Main.jack",
                Optional.of(new SourceSpan(26, 30)),
                1,
                27);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("Spring starts the configured backend application")
    void startsBackendApplicationContext() {
        //Arrange
        ConfigurableApplicationContext configuredContext = applicationContext;

        //Act
        boolean contextIsActive = configuredContext.isActive();

        //Assert
        assertThat(contextIsActive).isTrue();
    }

    @Test
    @DisplayName("A valid source returns HTTP 200 with a real per-file JACK, AST and VM trace")
    void returnsTraceWithoutTestDoubles() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(
                new CompilationSourceDto(JackSourceTestFactory.SOURCE_FILE_NAME, JackSourceTestFactory.assignment())));

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        assertSuccessfulTrace(request, response);
    }

    @Test
    @DisplayName("HTTP returns real optimization history and state references")
    void returnsOptimizationHistory() throws Exception {
        //Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        SourceDocument unchanged = JackSourceTestFactory.optimizationProgram("optimization-history", "Unchanged.jack");
        CompilationRequest request = new CompilationRequest(List.of(
                new CompilationSourceDto(source.sourceFileName(), source.sourceCode()),
                new CompilationSourceDto(unchanged.sourceFileName(), unchanged.sourceCode())));

        //Act
        MockHttpServletResponse response = submit(request);
        JsonNode trace = objectMapper.readTree(response.getContentAsString()).path("trace");
        List<JsonNode> steps = trace.path("optimizationSteps").valueStream().toList();

        //Assert
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(steps).hasSize(2);
        assertThat(steps)
                .extracting(step -> step.path("rule").asString())
                .containsExactly("CONSTANT_PROPAGATION", "DEAD_ASSIGNMENT_ELIMINATION");
        assertThat(steps)
                .allSatisfy(
                        step -> assertThat(step.path("sourceFile").asString()).isEqualTo("First.jack"));
        assertThat(steps.getFirst().path("beforeAst").asString()).isEqualTo("AST_0");
        assertThat(steps.getFirst().path("beforeJack").asString()).isEqualTo("JACK_0");
        assertThat(steps.getLast().path("beforeAst").asString())
                .isEqualTo(steps.getFirst().path("afterAst").asString());
        assertThat(trace.path("relations").valueStream().toList()).anySatisfy(relation -> {
            assertThat(relation.path("id").asString())
                    .isEqualTo(steps.getLast().path("relationId").asString());
            assertThat(relation.path("targets").isEmpty()).isTrue();
        });
        assertSuccessfulTrace(request, response);
    }

    @Test
    @DisplayName("The real lexer reports HTTP 400 and original CRLF positions through Application")
    void returnsRealLexicalFailure() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(new CompilationSourceDto(
                "Lexical.jack", "/* comment */\r\n  @\r\n" + JackSourceTestFactory.assignment())));
        CompilationDiagnostic expected = new CompilationDiagnostic(
                DiagnosticCode.LEXICAL_ERROR,
                CompilationPhase.LEXING,
                "token recognition error at: '@'",
                "Lexical.jack",
                Optional.of(new SourceSpan(17, 17)),
                2,
                3);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("The real parser reports HTTP 400 instead of accepting its recovered syntax tree")
    void returnsRealSyntaxFailure() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(new CompilationSourceDto(
                "Syntax.jack", JackSourceTestFactory.httpCompilationCrlfSource("diagnostics", "SyntaxMain.jack"))));
        CompilationDiagnostic expected = new CompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "extraneous input 'return' expecting {'constructor', 'function', 'method', 'field', 'static', '}'}",
                "Syntax.jack",
                Optional.of(new SourceSpan(16, 21)),
                2,
                3);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("Empty source reaches the real parser and returns an EOF diagnostic without a range")
    void returnsRealEndOfFileFailure() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(new CompilationSourceDto("Empty.jack", "")));
        CompilationDiagnostic expected = new CompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "mismatched input '<EOF>' expecting 'class'",
                "Empty.jack",
                Optional.empty(),
                1,
                1);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Both document orders return separate file representations in one HTTP 200 trace")
    void analyzesTwoClassesInEitherOrder(boolean reverseOrder) throws Exception {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> orderedSources = reverseOrder ? sources.reversed() : sources;
        CompilationRequest request = new CompilationRequest(orderedSources.stream()
                .map(source -> new CompilationSourceDto(source.sourceFileName(), source.sourceCode()))
                .toList());

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        assertSuccessfulTrace(request, response);
    }

    @Test
    @DisplayName("One request reports every failing file with its own filename, range and EOF position")
    void returnsDiagnosticsAcrossAllSources() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(
                new CompilationSourceDto(
                        "Lexical.jack", JackSourceTestFactory.httpCompilationCrlfSource("diagnostics", "Lexical.jack")),
                new CompilationSourceDto("Main.jack", JackSourceTestFactory.assignment()),
                new CompilationSourceDto(
                        "Syntax.jack", JackSourceTestFactory.httpCompilationCrlfSource("diagnostics", "Syntax.jack")),
                new CompilationSourceDto("Empty.jack", "")));
        CompilationDiagnostic lexical = new CompilationDiagnostic(
                DiagnosticCode.LEXICAL_ERROR,
                CompilationPhase.LEXING,
                "token recognition error at: '@'",
                "Lexical.jack",
                Optional.of(new SourceSpan(17, 17)),
                2,
                3);
        CompilationDiagnostic syntax = new CompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "extraneous input 'return' expecting {'constructor', 'function', 'method', 'field', 'static', '}'}",
                "Syntax.jack",
                Optional.of(new SourceSpan(18, 23)),
                2,
                3);
        CompilationDiagnostic eof = new CompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "mismatched input '<EOF>' expecting 'class'",
                "Empty.jack",
                Optional.empty(),
                1,
                1);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(lexical, syntax, eof);
    }

    @Test
    @DisplayName("Real semantic analysis returns HTTP 422 with the offending variable's CRLF location")
    void returnsRealSemanticFailure() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(new CompilationSourceDto(
                "Semantic.jack", JackSourceTestFactory.httpCompilationCrlfSource("diagnostics", "Semantic.jack"))));
        CompilationDiagnostic expected = new CompilationDiagnostic(
                DiagnosticCode.UNKNOWN_VARIABLE,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Unknown variable 'missing'.",
                "Semantic.jack",
                Optional.of(new SourceSpan(48, 54)),
                2,
                35);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("A missing cross-file call target reports HTTP 422 at the caller document")
    void returnsRealCallResolutionFailure() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(
                new CompilationSourceDto(
                        "Main.jack",
                        JackSourceTestFactory.httpCompilationSource("diagnostics", "MissingCallMain.jack")),
                new CompilationSourceDto(
                        "Helper.jack",
                        JackSourceTestFactory.httpCompilationSource("diagnostics", "MissingCallHelper.jack"))));
        CompilationDiagnostic expected = new CompilationDiagnostic(
                DiagnosticCode.UNKNOWN_FUNCTION,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Unknown subroutine 'Helper.missing'.",
                "Main.jack",
                Optional.of(new SourceSpan(52, 58)),
                1,
                53);

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("An individual class receives required OS functions and binary output without bootstrap")
    void compilesStandaloneClassThroughBinary() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(new CompilationSourceDto(
                "Helper.jack", JackSourceTestFactory.httpCompilationSource("linking", "Helper.jack"))));

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(200);
        List<JsonNode> representations = objectMapper
                .readTree(response.getContentAsString())
                .path("trace")
                .path("representations")
                .valueStream()
                .toList();
        assertThat(representations.getLast().path("stage").asString()).isEqualTo("BINARY");
        String binaryText =
                representations.getLast().path("content").path("text").asString();
        assertThat(binaryText).isNotEmpty();
        assertThat(binaryText.lines()).allMatch(line -> line.matches("[01]{16}"));
        JsonNode hack = representations.stream()
                .filter(rep -> rep.path("stage").asString().equals("HACK"))
                .findFirst()
                .orElseThrow();
        assertThat(hack.path("stage").asString()).isEqualTo("HACK");
        assertThat(hack.path("content").path("text").asString())
                .startsWith("(Helper.twice)\n")
                .contains("@Math.multiply", "(Math.multiply)")
                .doesNotContain("@Sys.init", "(Sys.init)");
        assertSuccessfulTrace(request, response);
    }

    @Test
    @DisplayName("A replacement OS class with a missing required function fails with HTTP 422")
    void rejectsIncompleteOsReplacement() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(
                new CompilationSourceDto(
                        "Main.jack", JackSourceTestFactory.httpCompilationSource("general", "EmptyMain.jack")),
                new CompilationSourceDto(
                        "Memory.jack", JackSourceTestFactory.httpCompilationSource("linking", "Memory.jack"))));

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(422);
        JsonNode responseJson = objectMapper.readTree(response.getContentAsString());
        assertThat(responseJson.has("trace")).isFalse();
        assertThat(responseJson.path("diagnostics").valueStream().toList())
                .singleElement()
                .satisfies(diagnostic -> {
                    assertThat(diagnostic.path("code").asString()).isEqualTo("INVALID_VM_PROGRAM");
                    assertThat(diagnostic.path("message").asString()).contains("Memory.alloc");
                });
    }

    /** Checks the expected filenames and stages, then compares the HTTP trace with the compilation service result. */
    private void assertSuccessfulTrace(CompilationRequest request, MockHttpServletResponse response) throws Exception {
        JsonNode responseJson = objectMapper.readTree(response.getContentAsString());
        assertThat(responseJson.propertyNames()).containsExactly("trace");
        List<JsonNode> representations =
                responseJson.path("trace").path("representations").valueStream().toList();
        assertThat(representations).anySatisfy(representation -> {
            assertThat(representation.path("stage").asString()).isEqualTo("HACK");
            assertThat(representation.hasNonNull("sourceFile")).isFalse();
        });
        assertThat(representations.getLast().hasNonNull("sourceFile")).isFalse();
        for (CompilationSourceDto source : request.sources()) {
            List<JsonNode> fileRepresentations = representations.stream()
                    .filter(representation ->
                            representation.path("sourceFile").asString().equals(source.sourceFileName()))
                    .toList();
            List<String> stages = fileRepresentations.stream()
                    .map(representation -> representation.path("stage").asString())
                    .toList();
            assertThat(stages).startsWith("JACK", "AST").endsWith("VM");
            assertThat(stages.size()).isGreaterThanOrEqualTo(3);
            assertThat((stages.size() - 3) % 2).isZero();
            for (int index = 2; index < stages.size() - 1; index += 2) {
                assertThat(stages.get(index)).isEqualTo("OPTIMIZED_AST");
                assertThat(stages.get(index + 1)).isEqualTo("OPTIMIZED_JACK");
            }
            assertThat(fileRepresentations)
                    .allSatisfy(representation -> assertThat(
                                    representation.path("sourceFile").asString())
                            .isEqualTo(source.sourceFileName()));
            assertThat(fileRepresentations
                            .getFirst()
                            .path("content")
                            .path("text")
                            .asString())
                    .isEqualTo(source.sourceCode());
        }
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        CompilationOutcome.Success direct = (CompilationOutcome.Success)
                compilationService.compile(sources, List.of(), EnumSet.allOf(OptimizationRule.class));
        JsonNode expected = objectMapper.readTree(objectMapper.writeValueAsString(traceMapper.toDto(direct.trace())));
        assertThat(responseJson.path("trace")).isEqualTo(expected);
    }

    @Test
    @DisplayName("HTTP exports shared binary words with sequence 4 and exact text ranges")
    void exportsCompleteBinaryTrace() throws Exception {
        //Arrange
        CompilationRequest request = new CompilationRequest(List.of(new CompilationSourceDto(
                "Start.jack", JackSourceTestFactory.httpCompilationSource("general", "EmptyMain.jack"))));

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(200);
        JsonNode trace = objectMapper.readTree(response.getContentAsString()).path("trace");
        JsonNode binary = trace.path("representations")
                .valueStream()
                .filter(rep -> rep.path("stage").asString().equals("BINARY"))
                .findFirst()
                .orElseThrow();
        assertThat(binary.path("sequenceNumber").asInt()).isEqualTo(4);
        assertThat(binary.has("sourceFile")).isFalse();
        String text = binary.path("content").path("text").asString();
        assertThat(text).startsWith("0000000100000000\n");
        assertThat(text.lines()).allMatch(line -> line.matches("[01]{16}"));
        assertThat(binary.path("fragments")
                        .valueStream()
                        .filter(fragment -> fragment.path("type").asString().equals("BINARY_INSTRUCTION"))
                        .count())
                .isEqualTo(text.lines().count());
        assertSuccessfulTrace(request, response);
    }

    @Test
    @DisplayName("A program exceeding ROM returns HTTP 422 without a partial successful trace")
    void reportsRomOverflow() throws Exception {
        //Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram("Average", "Main.jack");
        CompilationRequest request = new CompilationRequest(sources.stream()
                .map(source -> new CompilationSourceDto(source.sourceFileName(), source.sourceCode()))
                .toList());

        //Act
        MockHttpServletResponse response = submit(request);

        //Assert
        assertThat(response.getStatus()).isEqualTo(422);
        JsonNode json = objectMapper.readTree(response.getContentAsString());
        assertThat(json.has("trace")).isFalse();
        assertThat(json.path("diagnostics").valueStream().toList())
                .singleElement()
                .satisfies(diagnostic -> {
                    assertThat(diagnostic.path("code").asString()).isEqualTo("INVALID_HACK_PROGRAM");
                    assertThat(diagnostic.path("message").asString()).contains("32768 ROM");
                });
    }

    /**
     * Submits a compilation request through Spring MVC using the real services, validation and JSON mapping.
     */
    private MockHttpServletResponse submit(CompilationRequest request) throws Exception {
        return mockMvc.perform(post(ENDPOINT)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andReturn()
                .getResponse();
    }
}
