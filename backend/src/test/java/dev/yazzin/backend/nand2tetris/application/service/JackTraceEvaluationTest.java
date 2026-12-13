package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.localMappingsAvailable;
import static dev.yazzin.backend.support.source.JackSourceTestFactory.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.application.model.CompilationWarning;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.io.IOException;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvFileSource;

/** Validates the complete Jack trace for each program and compiler configuration in the evaluation table. */
@Tag("trace-evaluation")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class JackTraceEvaluationTest {
    private final TraceEvaluationReport report = new TraceEvaluationReport();

    @ParameterizedTest(name = "{0} - {7}")
    @CsvFileSource(resources = "/trace-evaluation.csv", numLinesToSkip = 1)
    @DisplayName("The trace satisfies the model invariants and matches the expected final stage and warnings")
    void validatesCompleteTrace(
            String id,
            String program,
            String files,
            String optimizations,
            String mapping,
            String expectedStage,
            String expectedWarning,
            String scenario) {
        // Arrange
        boolean available = mapping.equals("None") || localMappingsAvailable();
        String[] fileNames = files.split(" ");
        String folder = program.substring(program.lastIndexOf('/') + 1);
        report.start(
                id, scenario, folder, fileNames, optimizations, mapping, expectedStage, expectedWarning, available);
        assumeTrue(available, "This case requires local VM-to-Hack mappings");
        List<SourceDocument> sources = sources(program, folder, fileNames);

        Set<OptimizationRule> rules = switch (optimizations) {
            case "off" -> Set.of();
            case "all" -> EnumSet.allOf(OptimizationRule.class);
            default -> Set.of(OptimizationRule.valueOf(optimizations));
        };

        ClasspathVmHackMappingSource local = new ClasspathVmHackMappingSource();
        List<VmHackMapping> mappings = switch (mapping) {
            case "None" -> List.of();
            case "Local" -> local.loadMappings();
            case "Literal expansion" -> local.withLiteralExpansion();
            case "ROM boundary" -> local.withLabelBeyondRom();
            default -> throw new IllegalArgumentException(mapping);
        };

        // Act
        CompilationOutcome outcome = TraceProjectionTestFactory.service().compile(sources, rules, mappings);

        // Assert
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        CompilationOutcome.Success success = (CompilationOutcome.Success) outcome;
        CompilationTrace trace = success.trace();
        new CompilationTraceValidationService().validate(trace);
        assertThat(trace.relations()).isNotEmpty();
        for (SourceDocument source : sources) {
            assertThat(trace.representations())
                    .filteredOn(view -> view.sources().equals(List.of(source.sourceFileName())))
                    .extracting(Representation::displayName)
                    .containsSubsequence("Jack", "AST", "VM");
        }

        // Check the reason for stopping before binary output.
        assertThat(trace.representations().getLast().displayName()).isEqualTo(expectedStage);
        List<String> warnings = Optional.ofNullable(expectedWarning).stream().toList();
        assertThat(success.warnings()).extracting(CompilationWarning::code).containsExactlyElementsOf(warnings);
        if (rules.isEmpty()) {
            assertThat(trace.optimizationSteps()).isEmpty();
        }
        report.passed(id, trace);
    }

    private List<SourceDocument> sources(String program, String folder, String[] files) {
        // Both optimization modes use the same official source files in the same order.
        if (program.startsWith("project11/")) {
            return officialProgram(folder, files);
        }

        return switch (program) {
            case "jack-to-vm" ->
                Arrays.stream(files).map(JackSourceTestFactory::vmProgram).toList();
            case "trace-projection/nested-expressions" -> List.of(nestedExpressions());
            case "trace-projection/nested-access" -> List.of(projection("nested-access", files[0]));
            case "optimization-history" ->
                List.of(
                        new SourceDocument(
                                files[0],
                                optimizationProgram(program, "First.jack").sourceCode()),
                        optimizationProgram(program, files[1]),
                        optimizationProgram(program, files[2]));
            case "dead-assignment" ->
                List.of(new SourceDocument(
                        files[0],
                        optimizationProgram(program, files[0])
                                .sourceCode()
                                .replace("return 0; // TEST_STATEMENTS", "let x = 5; return 1;")));
            default -> loadProgramSources(program, files);
        };
    }

    @AfterAll
    void writeResults() throws IOException, NoSuchAlgorithmException {
        report.write();
        assertThat(report.caseCount()).isEqualTo(TraceEvaluationReport.CASES);
    }
}
