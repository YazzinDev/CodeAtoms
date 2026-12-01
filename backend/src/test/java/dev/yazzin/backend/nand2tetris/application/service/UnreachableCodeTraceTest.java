package dev.yazzin.backend.nand2tetris.application.service;

import static dev.yazzin.backend.nand2tetris.infrastructure.mapping.LocalVmHackMappingAssumptions.assumeLocalMappingsAvailable;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.infrastructure.mapping.ClasspathVmHackMappingSource;
import dev.yazzin.backend.shared.application.model.CompilationOutcome;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextContent;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import dev.yazzin.backend.support.trace.TraceProjectionTestFactory;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Trace for unreachable control flow elimination")
class UnreachableCodeTraceTest {
    @Test
    @DisplayName("Folding, retained branch and removed loop produce consecutive complete trace states")
    void tracesFoldedConditionAndControlFlowChanges() {
        assumeLocalMappingsAvailable();

        // Arrange
        SourceDocument source =
                JackSourceTestFactory.optimizationProgram("unreachable-control-flow", "TraceExample.jack");

        // Act
        CompilationOutcome.Success outcome = (CompilationOutcome.Success) TraceProjectionTestFactory.service()
                .compile(
                        List.of(source),
                        EnumSet.allOf(OptimizationRule.class),
                        new ClasspathVmHackMappingSource().loadMappings());
        CompilationTrace trace = outcome.trace();
        List<Representation> astStates = trace.representations().stream()
                .filter(representation -> "AST".equals(representation.displayName())
                        || "Optimized AST".equals(representation.displayName()))
                .toList();
        List<Representation> jackStates = trace.representations().stream()
                .filter(representation -> "Optimized Jack".equals(representation.displayName()))
                .toList();
        List<Relation> optimizations = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.OPTIMIZED_TO)
                .toList();

        // Assert
        assertThat(optimizations).hasSize(10);
        assertThat(astStates).hasSize(11);
        assertThat(jackStates).hasSize(10);
        assertThat(((TextContent) jackStates.get(1).content()).text()).contains("if (true)");
        assertThat(((TextContent) jackStates.get(2).content()).text())
                .contains("let x = 7;", "let x = (x + 1);", "while (false)")
                .doesNotContain("if (", "let x = 9;");
        assertThat(((TextContent) jackStates.getLast().content()).text()).doesNotContain("while (");
        assertThat(optimizations.get(2).sources())
                .containsExactly(fragmentId(astStates.get(2), AstFragmentType.IF_STATEMENT_NODE));
        assertThat(optimizations.get(2).targets())
                .hasSize(2)
                .allMatch(id -> fragmentIds(astStates.get(3), AstFragmentType.LET_STATEMENT_NODE)
                        .contains(id));
        assertThat(trace.optimizationSteps().get(2).changeRelationId())
                .isEqualTo(optimizations.get(2).id());
        assertThat(trace.optimizationSteps().get(2).beforeRepresentationIds().get(1))
                .isEqualTo(astStates.get(2).id());
        assertThat(trace.optimizationSteps().get(2).afterRepresentationIds().get(1))
                .isEqualTo(astStates.get(3).id());
        assertThat(optimizations.get(3).sources())
                .containsExactly(fragmentId(astStates.get(3), AstFragmentType.WHILE_STATEMENT_NODE));
        assertThat(optimizations.get(3).targets()).isEmpty();
        for (FragmentId retainedTarget : optimizations.get(2).targets()) {
            assertThat(trace.relations()).anySatisfy(relation -> {
                assertThat(relation.type()).isEqualTo(RelationType.MAPS_TO);
                assertThat(relation.targets()).contains(retainedTarget);
                assertThat(relation.sources())
                        .allMatch(fragmentIds(astStates.get(2), AstFragmentType.LET_STATEMENT_NODE)::contains);
            });
        }
        Representation vm = trace.representations().stream()
                .filter(representation -> "VM".equals(representation.displayName())
                        && representation.sources().stream().anyMatch(sourceName -> sourceName.endsWith(".jack")))
                .findFirst()
                .orElseThrow();

        assertThat(((TextContent) vm.content()).text()).doesNotContain("IF_TRUE", "WHILE_TEST");
    }

    /** Selects the only fragment of a type when the scenario contains one matching statement. */
    private FragmentId fragmentId(Representation representation, AstFragmentType type) {
        return representation.fragments().stream()
                .filter(fragment -> fragment.type() == type)
                .findFirst()
                .orElseThrow()
                .id();
    }

    /** Keeps only statement IDs from one AST state for checking cross-state mappings. */
    private Set<FragmentId> fragmentIds(Representation representation, AstFragmentType type) {
        return representation.fragments().stream()
                .filter(fragment -> fragment.type() == type)
                .map(Fragment::id)
                .collect(Collectors.toSet());
    }
}
