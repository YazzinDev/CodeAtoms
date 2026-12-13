package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.presentation.mapper.CompilationTraceDtoMapper;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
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
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source = JackSourceTestFactory.projection("nested-access", "IndexedArrayUpdate.jack");
        Set<OptimizationRule> enabledRules = enableConstantFolding
                ? EnumSet.of(OptimizationRule.CONSTANT_FOLDING)
                : EnumSet.noneOf(OptimizationRule.class);
        String expectedFile = enableConstantFolding
                ? "IndexedArrayUpdate.constant-folding.expected.json"
                : "IndexedArrayUpdate.unoptimized.expected.json";
        JsonMapper jsonMapper = JsonMapper.builder().build();
        JsonNode expectedTrace = jsonMapper.readTree(readLfText(SCENARIO + expectedFile));

        // Act
        CompilationOutcome outcome = TraceProjectionTestFactory.service()
                .compile(List.of(source), enabledRules, new ClasspathVmHackMappingSource().loadMappings());

        // Assert
        assertThat(outcome).isInstanceOf(CompilationOutcome.Success.class);
        CompilationTrace sourceTrace = selectSubmittedSourceTrace(((CompilationOutcome.Success) outcome).trace());
        CompilationTraceDtoMapper traceMapper = Mappers.getMapper(CompilationTraceDtoMapper.class);
        JsonNode actualTrace = jsonMapper.valueToTree(traceMapper.toApiDto(sourceTrace));
        assertThat(actualTrace).isEqualTo(expectedTrace);
    }

    /** Returns a trace containing representations tied to submitted files and relations between their fragments. */
    private CompilationTrace selectSubmittedSourceTrace(CompilationTrace trace) {
        // Select representations tied to submitted files and collect their fragment IDs.
        List<Representation> representations = trace.representations().stream()
                .filter(representation -> !"Hack".equals(representation.displayName())
                        && !"Binary".equals(representation.displayName())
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
