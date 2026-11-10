package dev.yazzin.backend.application.service;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.application.model.CompilationOutcome;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.optimization.OptimizationRule;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mapstruct.factory.Mappers;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@DisplayName("Compiler output used by frontend fragment navigation")
class VmFragmentProjectionTest {
    private static final String SCENARIO = "/jack-programs/fragment-selection/";

    @ParameterizedTest(name = "Source navigation with constant folding: {0}")
    @ValueSource(booleans = {false, true})
    @DisplayName("The shared navigation fixture matches actual compiler fragments, relations and text ranges")
    void projectsNavigationScenario(boolean enableConstantFolding) {
        // Arrange
        SourceDocument source = new SourceDocument("Example.jack", readLfText(SCENARIO + "Example.jack"));
        Set<OptimizationRule> enabledRules = enableConstantFolding
                ? EnumSet.of(OptimizationRule.CONSTANT_FOLDING)
                : EnumSet.noneOf(OptimizationRule.class);
        String expectedFile = enableConstantFolding ? "trace.optimized.json" : "trace.original.json";
        JsonMapper jsonMapper = JsonMapper.builder().build();
        JsonNode expectedTrace = jsonMapper.readTree(readLfText(SCENARIO + expectedFile));

        // Act
        CompilationOutcome outcome =
                TraceProjectionTestFactory.service().compile(List.of(source), List.of(), enabledRules);

        // Assert
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        CompilationTrace sourceTrace = selectSubmittedSourceTrace(((CompilationOutcome.Success) outcome).trace());
        CompilationTraceDtoMapper traceMapper = Mappers.getMapper(CompilationTraceDtoMapper.class);
        JsonNode actualTrace = jsonMapper.valueToTree(traceMapper.toDto(sourceTrace));
        assertThat(actualTrace).isEqualTo(expectedTrace);
    }

    /** Returns a trace containing representations tied to submitted files and relations between their fragments. */
    private CompilationTrace selectSubmittedSourceTrace(CompilationTrace trace) {
        // Select representations tied to submitted files and collect their fragment IDs.
        List<Representation> representations = trace.representations().stream()
                .filter(representation -> !JackCompilationStages.HACK.equals(representation.stage())
                        && !JackCompilationStages.BINARY.equals(representation.stage())
                        && representation.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack")))
                .toList();
        Set<FragmentId> fragmentIds = representations.stream()
                .flatMap(representation -> representation.fragments().stream())
                .map(Fragment::id)
                .collect(Collectors.toSet());

        // Keep only relations whose endpoints remain in the selected representations.
        List<Relation> relations = trace.relations().stream()
                .filter(relation ->
                        fragmentIds.containsAll(relation.sources()) && fragmentIds.containsAll(relation.targets()))
                .toList();
        return new CompilationTrace(representations, relations, trace.optimizationSteps());
    }
}
