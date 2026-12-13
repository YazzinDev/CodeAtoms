package dev.yazzin.backend;

import static dev.yazzin.backend.assertions.CompilationResponseJsonAssert.assertThatCompilationResponse;
import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.localMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import dev.yazzin.backend.nand2tetris.application.service.CompilationService;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationPhase;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.nand2tetris.domain.model.jack.JackAstCompilationResult;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmProgram;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.service.jack.JackCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmCompilerService;
import dev.yazzin.backend.nand2tetris.domain.service.vm.VmProgramAssemblyService;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.mapping.VmHackMappingDto;
import dev.yazzin.backend.nand2tetris.presentation.dto.compiler.optimization.OptimizationRuleDto;
import dev.yazzin.backend.nand2tetris.presentation.request.CompilationRequest;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.presentation.dto.compiler.source.CompilationSourceDto;
import dev.yazzin.backend.shared.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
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
    private static final String ENDPOINT = "/api/compilations/jack";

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

    @ParameterizedTest(
            name = "POST /api/compilations/jack records only {0} optimization steps and includes binary output")
    @EnumSource(
            value = OptimizationRuleDto.class,
            names = {"CONSTANT_FOLDING", "CONSTANT_PROPAGATION"})
    @DisplayName("POST /api/compilations/jack records only the selected optimization rule and includes binary output")
    void compilesWithSelectedRule(OptimizationRuleDto selectedRule) throws Exception {
        assumeLocalMappingsAvailable();
        // Arrange
        CompilationRequest request = optimizationRequest(List.of(selectedRule));

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        JsonNode trace = objectMapper.readTree(response.getContentAsString()).path("trace");
        assertThat(trace.path("representations")
                        .valueStream()
                        .map(representation ->
                                representation.path("displayName").asString())
                        .toList())
                .contains("Binary");
        assertThat(trace.path("optimizationSteps")
                        .valueStream()
                        .map(step -> step.path("rule").asString())
                        .toList())
                .isNotEmpty()
                .containsOnly(selectedRule.name());
    }

    @Test
    @DisplayName(
            "POST /api/compilations/jack includes binary output and no optimization steps when no rules are selected")
    void compilesWithoutOptimizationRules() throws Exception {
        assumeLocalMappingsAvailable();
        // Arrange
        CompilationRequest request = optimizationRequest(List.of());

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        JsonNode trace = objectMapper.readTree(response.getContentAsString()).path("trace");
        assertThat(trace.path("optimizationSteps")).isEmpty();
        assertThat(trace.path("representations")
                        .valueStream()
                        .map(representation ->
                                representation.path("displayName").asString())
                        .toList())
                .contains("Binary");
    }

    /** Uses arithmetic and a local read so each selected rule has an applicable source expression. */
    private CompilationRequest optimizationRequest(List<OptimizationRuleDto> selectedRules) {
        return new CompilationRequest(
                List.of(new CompilationSourceDto(
                        "OptimizationSelection.jack",
                        JackSourceTestFactory.httpCompilationSource(
                                "optimization-selection", "OptimizationSelection.jack"))),
                selectedRules,
                List.of());
    }

    @Test
    @DisplayName("Config supplies the bundled OS alongside independently compiled project modules")
    void configuredOsPackageIsAvailable() {
        // Arrange
        SourceDocument source = new SourceDocument(
                "Main.jack", JackSourceTestFactory.httpCompilationSource("general", "EmptyMain.jack"));
        JackAstCompilationResult.Success compilation =
                (JackAstCompilationResult.Success) compilerService.compile(List.of(source), CompilationObserver.NONE);

        // Act
        List<RenderedVmModule> modules =
                vmCompiler.compile(compilation.classes(), CompilationObserver.NONE).modules().stream()
                        .filter(module -> module.module().moduleName().equals("Main"))
                        .toList();
        VmProgram program = vmProgramAssembly.assembleVmProgram(modules);

        // Assert
        assertThat(program.projectModules()).containsExactlyElementsOf(modules);
        assertThat(program.libraryModules())
                .extracting(module -> module.module().moduleName())
                .containsExactly("Array", "Keyboard", "Math", "Memory", "Output", "Screen", "String", "Sys");
    }

    @Test
    @DisplayName("Config exposes separate JACK and VM stages independently of the trace HTTP contract")
    void configuredCompilerProducesNamedVmOutput() {
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();

        // Act
        JackAstCompilationResult result = compilerService.compile(sources, CompilationObserver.NONE);

        JackAstCompilationResult.Success success = (JackAstCompilationResult.Success) result;
        List<RenderedVmModule> modules =
                vmCompiler.compile(success.classes(), CompilationObserver.NONE).modules();

        // Assert
        assertThat(result).isInstanceOf(JackAstCompilationResult.Success.class);
        assertThat(modules).extracting(module -> module.module().moduleName()).containsExactly("Main", "Helper");
        assertThat(modules)
                .extracting(RenderedVmModule::text)
                .containsExactly(
                        "function Main.compute 0\ncall Helper.value 0\nreturn",
                        "function Helper.value 0\npush constant 2\npush constant 3\nadd\nreturn");
    }

    @Test
    @DisplayName("POST /api/compilations/jack returns HTTP 200 for loops, OS calls and returns in both branches")
    void acceptsControlFlowAndLibraryCalls() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        String source = JackSourceTestFactory.httpCompilationSource("general", "ControlFlow.jack");
        CompilationRequest request =
                new CompilationRequest(List.of(new CompilationSourceDto("Main.jack", source)), null, null);

        // Act
        JsonNode directTrace = compileTraceDirectly(request);
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        assertSuccessfulTrace(request, response, directTrace);
    }

    @Test
    @DisplayName("A missing return path produces HTTP 422 at the subroutine declaration")
    void reportsMissingReturnPath() throws Exception {
        // Arrange
        String source = JackSourceTestFactory.httpCompilationSource("diagnostics", "MissingReturn.jack");
        CompilationRequest request =
                new CompilationRequest(List.of(new CompilationSourceDto("Main.jack", source)), null, null);
        JackCompilationDiagnostic expected = new JackCompilationDiagnostic(
                DiagnosticCode.MISSING_RETURN,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Subroutine can reach its end without returning.",
                "Main.jack",
                Optional.of(new SourceSpan(26, 30)),
                1,
                27);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("Spring starts the configured backend application")
    void startsBackendApplicationContext() {
        // Arrange
        ConfigurableApplicationContext configuredContext = applicationContext;

        // Act
        boolean contextIsActive = configuredContext.isActive();

        // Assert
        assertThat(contextIsActive).isTrue();
    }

    @Test
    @DisplayName(
            "POST /api/compilations/jack returns HTTP 200 with JACK, AST and VM representations for the submitted file")
    void returnsTraceWithoutTestDoubles() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(new CompilationSourceDto(
                        JackSourceTestFactory.SOURCE_FILE_NAME, JackSourceTestFactory.assignment())),
                null,
                null);

        // Act
        JsonNode directTrace = compileTraceDirectly(request);
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        assertSuccessfulTrace(request, response, directTrace);
    }

    @Test
    @DisplayName(
            "POST /api/compilations/jack links constant propagation and removals to consecutive AST and JACK states")
    void returnsOptimizationHistory() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.optimizationProgram("optimization-history", "First.jack");
        SourceDocument unchanged = JackSourceTestFactory.optimizationProgram("optimization-history", "Unchanged.jack");
        CompilationRequest request = new CompilationRequest(
                List.of(
                        new CompilationSourceDto(source.sourceFileName(), source.sourceCode()),
                        new CompilationSourceDto(unchanged.sourceFileName(), unchanged.sourceCode())),
                null,
                null);

        // Act
        JsonNode directTrace = compileTraceDirectly(request);
        MockHttpServletResponse response = submit(request);
        JsonNode trace = objectMapper.readTree(response.getContentAsString()).path("trace");
        List<JsonNode> steps = trace.path("optimizationSteps").valueStream().toList();

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(steps)
                .extracting(step -> step.path("rule").asString())
                .containsExactly("CONSTANT_PROPAGATION", "DEAD_ASSIGNMENT_ELIMINATION", "UNUSED_VARIABLE_ELIMINATION");
        assertThat(steps)
                .allSatisfy(
                        step -> assertThat(step.path("sourceFile").asString()).isEqualTo("First.jack"));
        assertThat(steps.getFirst().path("beforeRepresentationIds").get(1).asString())
                .isEqualTo("AST_0");
        assertThat(steps.getFirst().path("beforeRepresentationIds").get(0).asString())
                .isEqualTo("JACK_0");
        JsonNode assignmentRemovalStep = steps.get(1);
        assertThat(assignmentRemovalStep.path("beforeRepresentationIds"))
                .isEqualTo(steps.getFirst().path("afterRepresentationIds"));
        assertThat(steps.getLast().path("beforeRepresentationIds"))
                .isEqualTo(assignmentRemovalStep.path("afterRepresentationIds"));
        assertThat(trace.path("relations").valueStream().toList()).anySatisfy(relation -> {
            assertThat(relation.path("id").asString())
                    .isEqualTo(steps.getLast().path("changeRelationId").asString());
            assertThat(relation.path("targets").isEmpty()).isTrue();
        });
        assertSuccessfulTrace(request, response, directTrace);
    }

    @Test
    @DisplayName(
            "POST /api/compilations/jack returns HTTP 400 with the invalid token position in the original CRLF source")
    void returnsRealLexicalFailure() throws Exception {
        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(new CompilationSourceDto(
                        "Lexical.jack", "/* comment */\r\n  @\r\n" + JackSourceTestFactory.assignment())),
                null,
                null);
        JackCompilationDiagnostic expected = new JackCompilationDiagnostic(
                DiagnosticCode.LEXICAL_ERROR,
                CompilationPhase.LEXING,
                "token recognition error at: '@'",
                "Lexical.jack",
                Optional.of(new SourceSpan(17, 17)),
                2,
                3);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("POST /api/compilations/jack returns HTTP 400 for a class-level return statement")
    void returnsRealSyntaxFailure() throws Exception {
        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(new CompilationSourceDto(
                        "Syntax.jack",
                        JackSourceTestFactory.httpCompilationCrlfSource("diagnostics", "SyntaxMain.jack"))),
                null,
                null);
        JackCompilationDiagnostic expected = new JackCompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "extraneous input 'return' expecting {'constructor', 'function', 'method', 'field', 'static', '}'}",
                "Syntax.jack",
                Optional.of(new SourceSpan(16, 21)),
                2,
                3);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("POST /api/compilations/jack returns an EOF diagnostic without a text range for empty source")
    void returnsRealEndOfFileFailure() throws Exception {
        // Arrange
        CompilationRequest request =
                new CompilationRequest(List.of(new CompilationSourceDto("Empty.jack", "")), null, null);
        JackCompilationDiagnostic expected = new JackCompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "mismatched input '<EOF>' expecting 'class'",
                "Empty.jack",
                Optional.empty(),
                1,
                1);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @DisplayName("Both document orders return separate file representations in one HTTP 200 trace")
    void analyzesTwoClassesInEitherOrder(boolean reverseOrder) throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.twoClassProgram();
        List<SourceDocument> orderedSources = reverseOrder ? sources.reversed() : sources;
        CompilationRequest request = new CompilationRequest(
                orderedSources.stream()
                        .map(source -> new CompilationSourceDto(source.sourceFileName(), source.sourceCode()))
                        .toList(),
                null,
                null);

        // Act
        JsonNode directTrace = compileTraceDirectly(request);
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.OK.value());
        assertSuccessfulTrace(request, response, directTrace);
    }

    @Test
    @DisplayName("One request reports every failing file with its own filename, range and EOF position")
    void returnsDiagnosticsAcrossAllSources() throws Exception {
        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(
                        new CompilationSourceDto(
                                "Lexical.jack",
                                JackSourceTestFactory.httpCompilationCrlfSource("diagnostics", "Lexical.jack")),
                        new CompilationSourceDto("Main.jack", JackSourceTestFactory.assignment()),
                        new CompilationSourceDto(
                                "Syntax.jack",
                                JackSourceTestFactory.httpCompilationCrlfSource("diagnostics", "Syntax.jack")),
                        new CompilationSourceDto("Empty.jack", "")),
                null,
                null);
        JackCompilationDiagnostic lexical = new JackCompilationDiagnostic(
                DiagnosticCode.LEXICAL_ERROR,
                CompilationPhase.LEXING,
                "token recognition error at: '@'",
                "Lexical.jack",
                Optional.of(new SourceSpan(17, 17)),
                2,
                3);
        JackCompilationDiagnostic syntax = new JackCompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "extraneous input 'return' expecting {'constructor', 'function', 'method', 'field', 'static', '}'}",
                "Syntax.jack",
                Optional.of(new SourceSpan(18, 23)),
                2,
                3);
        JackCompilationDiagnostic eof = new JackCompilationDiagnostic(
                DiagnosticCode.SYNTAX_ERROR,
                CompilationPhase.PARSING,
                "mismatched input '<EOF>' expecting 'class'",
                "Empty.jack",
                Optional.empty(),
                1,
                1);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(lexical, syntax, eof);
    }

    @Test
    @DisplayName("POST /api/compilations/jack returns HTTP 422 with the undeclared variable position in CRLF source")
    void returnsRealSemanticFailure() throws Exception {
        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(new CompilationSourceDto(
                        "Semantic.jack",
                        JackSourceTestFactory.httpCompilationCrlfSource("diagnostics", "Semantic.jack"))),
                null,
                null);
        JackCompilationDiagnostic expected = new JackCompilationDiagnostic(
                DiagnosticCode.UNKNOWN_VARIABLE,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Unknown variable 'missing'.",
                "Semantic.jack",
                Optional.of(new SourceSpan(48, 54)),
                2,
                35);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("A missing cross-file call target reports HTTP 422 at the caller document")
    void returnsRealCallResolutionFailure() throws Exception {
        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(
                        new CompilationSourceDto(
                                "Main.jack",
                                JackSourceTestFactory.httpCompilationSource("diagnostics", "MissingCallMain.jack")),
                        new CompilationSourceDto(
                                "Helper.jack",
                                JackSourceTestFactory.httpCompilationSource("diagnostics", "MissingCallHelper.jack"))),
                null,
                null);
        JackCompilationDiagnostic expected = new JackCompilationDiagnostic(
                DiagnosticCode.UNKNOWN_FUNCTION,
                CompilationPhase.SEMANTIC_ANALYSIS,
                "Unknown subroutine 'Helper.missing'.",
                "Main.jack",
                Optional.of(new SourceSpan(52, 58)),
                1,
                53);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_CONTENT.value());
        assertThatCompilationResponse(objectMapper.readTree(response.getContentAsString()))
                .containsOnlySourceDiagnostics(expected);
    }

    @Test
    @DisplayName("An individual class receives required OS functions and binary output without bootstrap")
    void compilesStandaloneClassThroughBinary() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(new CompilationSourceDto(
                        "StandaloneMultiplier.jack",
                        JackSourceTestFactory.httpCompilationSource("linking", "StandaloneMultiplier.jack"))),
                null,
                null);

        // Act
        JsonNode directTrace = compileTraceDirectly(request);
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        List<JsonNode> representations = objectMapper
                .readTree(response.getContentAsString())
                .path("trace")
                .path("representations")
                .valueStream()
                .toList();
        assertThat(representations.getLast().path("displayName").asString()).isEqualTo("Binary");
        String binaryText =
                representations.getLast().path("content").path("text").asString();
        assertThat(binaryText).isNotEmpty();
        assertThat(binaryText.lines()).allMatch(line -> line.matches("[01]{16}"));
        JsonNode hack = representations.stream()
                .filter(rep -> rep.path("displayName").asString().equals("Hack"))
                .findFirst()
                .orElseThrow();
        assertThat(hack.path("displayName").asString()).isEqualTo("Hack");
        assertThat(hack.path("content").path("text").asString())
                .startsWith("(StandaloneMultiplier.twice)\n")
                .contains("@Math.multiply", "(Math.multiply)")
                .doesNotContain("@Sys.init", "(Sys.init)");
        assertSuccessfulTrace(request, response, directTrace);
    }

    @Test
    @DisplayName("A replacement OS class with a missing required function fails with HTTP 422")
    void rejectsIncompleteOsReplacement() throws Exception {
        assumeLocalMappingsAvailable();
        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(
                        new CompilationSourceDto(
                                "Main.jack", JackSourceTestFactory.httpCompilationSource("general", "EmptyMain.jack")),
                        new CompilationSourceDto(
                                "Memory.jack",
                                JackSourceTestFactory.httpCompilationSource("linking", "IncompleteMemory.jack"))),
                null,
                null);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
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

    /** Runs the application entry point for comparison with the configured HTTP entry point. */
    private JsonNode compileTraceDirectly(CompilationRequest request) throws Exception {
        List<SourceDocument> sources = request.sources().stream()
                .map(source -> new SourceDocument(source.sourceFileName(), source.sourceCode()))
                .toList();
        CompilationOutcome.Success direct = (CompilationOutcome.Success) compilationService.compile(
                sources, EnumSet.allOf(OptimizationRule.class), new ClasspathVmHackMappingSource().loadMappings());
        return objectMapper.readTree(objectMapper.writeValueAsString(traceMapper.toApiDto(direct.trace())));
    }

    /** Checks source names and representation order against the compilation service result. */
    private void assertSuccessfulTrace(
            CompilationRequest request, MockHttpServletResponse response, JsonNode directTrace) throws Exception {
        JsonNode responseJson = objectMapper.readTree(response.getContentAsString());
        assertThat(responseJson.propertyNames()).containsExactly("trace", "warnings");
        assertThat(responseJson.required("warnings").isEmpty()).isTrue();
        List<JsonNode> representations =
                responseJson.path("trace").path("representations").valueStream().toList();
        assertThat(representations).anySatisfy(representation -> {
            assertThat(representation.path("displayName").asString()).isEqualTo("Hack");
            assertThat(representation.path("sources").isArray()).isTrue();
        });
        assertThat(representations.getLast().path("sources").isArray()).isTrue();
        for (CompilationSourceDto source : request.sources()) {
            List<JsonNode> fileRepresentations = representations.stream()
                    .filter(representation -> representation.path("sources").size() == 1
                            && !representation.path("displayName").asString().equals("Hack")
                            && !representation.path("displayName").asString().equals("Binary")
                            && representation.path("sources").get(0).asString().equals(source.sourceFileName()))
                    .toList();
            List<String> representationNames = fileRepresentations.stream()
                    .map(representation -> representation.path("displayName").asString())
                    .toList();
            assertThat(representationNames).startsWith("Jack", "AST").endsWith("VM");
            assertThat(representationNames.size()).isGreaterThanOrEqualTo(3);
            assertThat((representationNames.size() - 3) % 2).isZero();
            for (int index = 2; index < representationNames.size() - 1; index += 2) {
                assertThat(representationNames.get(index)).isEqualTo("Optimized AST");
                assertThat(representationNames.get(index + 1)).isEqualTo("Optimized Jack");
            }
            assertThat(fileRepresentations)
                    .allSatisfy(representation -> assertThat(
                                    representation.path("sources").get(0).asString())
                            .isEqualTo(source.sourceFileName()));
            assertThat(fileRepresentations
                            .getFirst()
                            .path("content")
                            .path("text")
                            .asString())
                    .isEqualTo(source.sourceCode());
        }
        assertThat(responseJson.path("trace")).isEqualTo(directTrace);
    }

    @Test
    @DisplayName("POST /api/compilations/jack exports shared BINARY words with exact text ranges")
    void exportsCompleteBinaryTrace() throws Exception {
        assumeLocalMappingsAvailable();

        // Arrange
        CompilationRequest request = new CompilationRequest(
                List.of(new CompilationSourceDto(
                        "Start.jack", JackSourceTestFactory.httpCompilationSource("general", "EmptyMain.jack"))),
                null,
                null);

        // Act
        JsonNode directTrace = compileTraceDirectly(request);
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        JsonNode trace = objectMapper.readTree(response.getContentAsString()).path("trace");
        JsonNode binary = trace.path("representations")
                .valueStream()
                .filter(rep -> rep.path("displayName").asString().equals("Binary"))
                .findFirst()
                .orElseThrow();
        assertThat(binary.path("sources").isArray()).isTrue();
        String text = binary.path("content").path("text").asString();
        assertThat(text).startsWith("0000000100000000\n");
        assertThat(text.lines()).allMatch(line -> line.matches("[01]{16}"));
        assertThat(binary.path("fragments")
                        .valueStream()
                        .filter(fragment -> fragment.path("type").asString().equals("BINARY_INSTRUCTION"))
                        .count())
                .isEqualTo(text.lines().count());
        assertSuccessfulTrace(request, response, directTrace);
    }

    @Test
    @DisplayName("A program exceeding ROM returns a trace through Hack and an HTTP warning")
    void reportsRomOverflow() throws Exception {
        assumeLocalMappingsAvailable();
        // Arrange
        List<SourceDocument> sources = JackSourceTestFactory.officialProgram("Average", "Main.jack");
        CompilationRequest request = new CompilationRequest(
                sources.stream()
                        .map(source -> new CompilationSourceDto(source.sourceFileName(), source.sourceCode()))
                        .toList(),
                null,
                null);

        // Act
        MockHttpServletResponse response = submit(request);

        // Assert
        assertThat(response.getStatus()).isEqualTo(200);
        JsonNode json = objectMapper.readTree(response.getContentAsString());
        List<JsonNode> representations =
                json.path("trace").path("representations").valueStream().toList();
        assertThat(representations.getLast().path("displayName").asString()).isEqualTo("Hack");
        assertThat(representations)
                .noneMatch(representation ->
                        representation.path("displayName").asString().equals("Binary"));
        assertThat(json.path("warnings").valueStream().toList()).singleElement().satisfies(warning -> {
            assertThat(warning.path("code").asString()).isEqualTo("HACK_ROM_LIMIT_EXCEEDED");
            assertThat(warning.path("message").asString()).contains("32768");
        });
    }

    /**
     * Submits a compilation request through Spring MVC using the real services, validation and JSON mapping.
     */
    private MockHttpServletResponse submit(CompilationRequest request) throws Exception {
        if (localMappingsAvailable() && request.mappings().isEmpty()) {
            List<VmHackMappingDto> testMappings = new ClasspathVmHackMappingSource()
                    .loadMappings().stream()
                            .map(mapping -> new VmHackMappingDto(mapping.vm(), mapping.hack()))
                            .toList();
            request = new CompilationRequest(request.sources(), request.enabledOptimizationRules(), testMappings);
        }
        return mockMvc.perform(post(ENDPOINT)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andReturn()
                .getResponse();
    }
}
