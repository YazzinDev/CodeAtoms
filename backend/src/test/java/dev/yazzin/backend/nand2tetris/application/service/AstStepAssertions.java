package dev.yazzin.backend.nand2tetris.application.service;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.AstFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeNode;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Checks one Jack rewrite against nodes selected from the two trees independently of the relations. */
final class AstStepAssertions {
    private final OptimizationStep step;
    private final Relation change;
    private final Representation original;
    private final Representation optimized;
    private final List<Relation> mappings;

    /** Selects a zero-based step and limits correspondence checks to its two ASTs. */
    AstStepAssertions(CompilationTrace trace, int stepIndex) {
        step = trace.optimizationSteps().get(stepIndex);
        original = ast(trace, step.beforeRepresentationIds());
        optimized = ast(trace, step.afterRepresentationIds());

        List<Relation> changes = trace.relations().stream()
                .filter(relation -> relation.id().equals(step.changeRelationId()))
                .toList();
        assertThat(changes).as("Change for %s", step).hasSize(1);
        change = changes.getFirst();

        Set<FragmentId> originalIds =
                original.fragments().stream().map(Fragment::id).collect(Collectors.toSet());
        Set<FragmentId> optimizedIds =
                optimized.fragments().stream().map(Fragment::id).collect(Collectors.toSet());
        assertThat(trace.relations())
                .filteredOn(relation -> relation.type() == RelationType.MAPS_TO)
                .noneMatch(relation -> !Collections.disjoint(relation.sources(), optimizedIds)
                        && !Collections.disjoint(relation.targets(), originalIds));
        mappings = trace.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO)
                .filter(relation -> !Collections.disjoint(relation.sources(), originalIds)
                        && !Collections.disjoint(relation.targets(), optimizedIds))
                .toList();
    }

    /** Finds the only tree among the representations of a Jack state. */
    private static Representation ast(CompilationTrace trace, List<RepresentationId> state) {
        List<Representation> trees = trace.representations().stream()
                .filter(view -> state.contains(view.id()) && view.content() instanceof TreeContent)
                .toList();
        assertThat(trees).as("AST in %s", state).hasSize(1);
        return trees.getFirst();
    }

    /** Selects the original node by direct child labels starting at the class. */
    TreeNode before(String... path) {
        return node(((TreeContent) original.content()).root(), path);
    }

    /** Selects the resulting node by direct child labels starting at the class. */
    TreeNode after(String... path) {
        return node(((TreeContent) optimized.content()).root(), path);
    }

    /** Each label must identify one child. Tests distinguish repeated siblings by position. */
    private static TreeNode node(TreeNode root, String[] path) {
        TreeNode parent = root;
        for (String label : path) {
            List<TreeNode> matches = parent.children().stream()
                    .filter(child -> child.label().equals(label))
                    .toList();
            assertThat(matches).as("%s under %s", label, parent.label()).hasSize(1);
            parent = matches.getFirst();
        }
        return parent;
    }

    /** Checks the exact replacement roots. A deletion has no targets and the old root never persists. */
    void assertChange(OptimizationRule rule, TreeNode source, TreeNode... targets) {
        assertThat(step.rule()).isEqualTo(rule.name());
        assertThat(change.type()).isEqualTo(RelationType.OPTIMIZED_TO);
        assertThat(change.sources()).containsExactly(source.fragmentId());
        assertThat(change.targets())
                .containsExactlyInAnyOrderElementsOf(
                        Arrays.stream(targets).map(TreeNode::fragmentId).toList());
        assertNotRetained(source);
    }

    /** Confirms that each changed endpoint is declared with its expected type in the corresponding state. */
    void assertChangeTypes(AstFragmentType sourceType, AstFragmentType... targetTypes) {
        assertThat(original.fragments())
                .filteredOn(fragment -> change.sources().contains(fragment.id()))
                .extracting(Fragment::type)
                .containsExactly(sourceType);
        assertThat(optimized.fragments())
                .filteredOn(fragment -> change.targets().contains(fragment.id()))
                .extracting(Fragment::type)
                .containsExactlyInAnyOrder(targetTypes);
    }

    /** Checks a correspondence at the same named path on both sides of the rewrite. */
    void assertRetained(String... path) {
        assertRetained(before(path), after(path));
    }

    /** Requires one exclusive pair, including when a statement moves out of a branch. */
    void assertRetained(TreeNode source, TreeNode target) {
        assertThat(mappings)
                .filteredOn(mapping -> mapping.sources().contains(source.fragmentId())
                        || mapping.targets().contains(target.fragmentId()))
                .as("Correspondence from %s to %s", source, target)
                .singleElement()
                .satisfies(mapping -> {
                    assertThat(mapping.sources()).containsExactly(source.fragmentId());
                    assertThat(mapping.targets()).containsExactly(target.fragmentId());
                });
    }

    /** A discarded node has no direct correspondence in the next AST. */
    void assertNotRetained(TreeNode source) {
        assertThat(mappings).noneMatch(mapping -> mapping.sources().contains(source.fragmentId()));
    }
}
