package dev.yazzin.backend.shared.domain.service.trace;

import dev.yazzin.backend.shared.domain.exception.trace.TraceValidationException;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.*;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Checks complete trace structure in compiler contract tests. */
public final class CompilationTraceValidationService {
    /** Rejects missing fragments, invalid ranges and inconsistent hierarchies as internal errors. */
    public void validate(CompilationTrace trace) {
        Set<String> traceIds = new HashSet<>();
        Map<FragmentId, Representation> representationByFragment = indexRepresentations(trace, traceIds);
        Map<FragmentId, FragmentId> parentByFragment = new HashMap<>();
        for (Relation relation : trace.relations()) {
            require(
                    traceIds.add(relation.id().value()),
                    "Duplicate ID: " + relation.id().value());
            validateRelation(relation, representationByFragment, parentByFragment);
        }
        validateAcyclic(parentByFragment);
        validateOptimizationSteps(trace, representationByFragment);
        for (Representation representation : trace.representations()) {
            switch (representation.content()) {
                case TextContent text -> validateText(representation, text, parentByFragment);
                case TreeContent tree -> validateTree(representation, tree, parentByFragment);
            }
        }
    }

    /** Checks optimization states and relations without depending on compiler-specific stages. */
    private void validateOptimizationSteps(
            CompilationTrace trace, Map<FragmentId, Representation> representationByFragment) {
        Map<RepresentationId, Representation> representationsById = trace.representations().stream()
                .collect(Collectors.toMap(Representation::id, representation -> representation));
        Map<RelationId, Relation> relationsById =
                trace.relations().stream().collect(Collectors.toMap(Relation::id, relation -> relation));
        Set<RelationId> optimizationRelationIds = new HashSet<>();
        Map<String, OptimizationStep> previousStepBySource = new HashMap<>();
        for (OptimizationStep step : trace.optimizationSteps()) {
            validateOptimizationStep(step, representationsById, relationsById, representationByFragment);
            require(
                    optimizationRelationIds.add(step.changeRelationId()),
                    "Optimization relation is reused: " + step.changeRelationId());
            OptimizationStep previousStep = previousStepBySource.put(step.sourceFile(), step);
            if (previousStep != null) {
                require(
                        new HashSet<>(previousStep.afterRepresentationIds())
                                .equals(new HashSet<>(step.beforeRepresentationIds())),
                        "Optimization states are not consecutive for " + step.sourceFile());
            }
        }
        for (Relation relation : trace.relations()) {
            if (relation.type() == RelationType.OPTIMIZED_TO) {
                require(
                        optimizationRelationIds.contains(relation.id()),
                        "Optimization relation has no step: " + relation.id());
            }
        }
    }

    /** Checks that a step's representations and relation belong to the same source and states. */
    private void validateOptimizationStep(
            OptimizationStep step,
            Map<RepresentationId, Representation> representationsById,
            Map<RelationId, Relation> relationsById,
            Map<FragmentId, Representation> representationByFragment) {
        for (RepresentationId representationId : step.beforeRepresentationIds()) {
            requireOptimizationRepresentation(representationsById, representationId, step.sourceFile());
        }
        for (RepresentationId representationId : step.afterRepresentationIds()) {
            requireOptimizationRepresentation(representationsById, representationId, step.sourceFile());
        }
        Relation relation = relationsById.get(step.changeRelationId());
        require(relation != null && relation.type() == RelationType.OPTIMIZED_TO, "Invalid optimization relation");
        require(
                relation.sources().stream()
                        .allMatch(fragment -> representationByFragment.get(fragment) != null
                                && step.beforeRepresentationIds()
                                        .contains(representationByFragment
                                                .get(fragment)
                                                .id())),
                "Optimization source belongs to another state");
        require(
                relation.targets().stream()
                        .allMatch(fragment -> representationByFragment.get(fragment) != null
                                && step.afterRepresentationIds()
                                        .contains(representationByFragment
                                                .get(fragment)
                                                .id())),
                "Optimization target belongs to another state");
    }

    /** Rejects absent or foreign state references before checking the relation. */
    private void requireOptimizationRepresentation(
            Map<RepresentationId, Representation> representationsById,
            RepresentationId representationId,
            String sourceFile) {
        Representation representation = representationsById.get(representationId);
        require(representation != null, "Unknown optimization representation: " + representationId);
        require(representation.sources().contains(sourceFile), "Optimization source file mismatch");
    }

    /** Builds ownership once so relations cannot silently cross representation boundaries. */
    private Map<FragmentId, Representation> indexRepresentations(CompilationTrace trace, Set<String> traceIds) {
        Map<FragmentId, Representation> representationByFragment = new HashMap<>();
        for (Representation representation : trace.representations()) {
            require(
                    traceIds.add(representation.id().value()),
                    "Duplicate ID: " + representation.id().value());
            for (Fragment fragment : representation.fragments()) {
                require(
                        traceIds.add(fragment.id().value()),
                        "Duplicate ID: " + fragment.id().value());
                representationByFragment.put(fragment.id(), representation);
            }
        }
        return representationByFragment;
    }

    /** Separates local containment from cross-representation transformations. */
    private void validateRelation(
            Relation relation,
            Map<FragmentId, Representation> representationByFragment,
            Map<FragmentId, FragmentId> parentByFragment) {
        require(!relation.sources().isEmpty(), "Relation has no sources: " + relation.id());
        require(
                !relation.targets().isEmpty() || relation.type() == RelationType.OPTIMIZED_TO,
                "Relation has no targets: " + relation.id());
        relation.sources()
                .forEach(source -> require(representationByFragment.containsKey(source), "Unknown source: " + source));
        relation.targets()
                .forEach(target -> require(representationByFragment.containsKey(target), "Unknown target: " + target));
        if (relation.type() == RelationType.CONTAINS) {
            validateContainment(relation, representationByFragment, parentByFragment);
            return;
        }
        for (FragmentId source : relation.sources()) {
            for (FragmentId target : relation.targets()) {
                require(
                        representationByFragment.get(source) != representationByFragment.get(target),
                        "Transformation stays in one representation: " + relation.id());
            }
        }
    }

    /** Each contained fragment has one direct parent in the same representation. */
    private void validateContainment(
            Relation relation,
            Map<FragmentId, Representation> representationByFragment,
            Map<FragmentId, FragmentId> parentByFragment) {
        require(relation.sources().size() == 1, "CONTAINS needs one parent: " + relation.id());
        FragmentId parent = relation.sources().iterator().next();
        for (FragmentId child : relation.targets()) {
            require(
                    representationByFragment.get(parent) == representationByFragment.get(child),
                    "CONTAINS crosses representations: " + relation.id());
            require(!parent.equals(child), "Fragment contains itself: " + parent);
            require(parentByFragment.putIfAbsent(child, parent) == null, "Repeated containment parent for: " + child);
        }
    }

    /** Walking parent chains also catches cycles that do not start at a representation root. */
    private void validateAcyclic(Map<FragmentId, FragmentId> parentByFragment) {
        Set<FragmentId> checkedFragments = new HashSet<>();
        for (FragmentId child : parentByFragment.keySet()) {
            Set<FragmentId> path = new HashSet<>();
            FragmentId ancestor = child;
            while (ancestor != null && !checkedFragments.contains(ancestor)) {
                require(path.add(ancestor), "Containment cycle at: " + ancestor);
                ancestor = parentByFragment.get(ancestor);
            }
            checkedFragments.addAll(path);
        }
    }

    /** Requires a complete local mapping and bounds every inclusive range by its actual text. */
    private void validateText(
            Representation representation, TextContent text, Map<FragmentId, FragmentId> parentByFragment) {
        Set<FragmentId> fragmentIds = fragmentIds(representation);
        Map<FragmentId, List<TextRange>> rangesByFragment = indexTextRanges(fragmentIds, text);
        Set<FragmentId> lineMappedFragments = validateLineMappings(fragmentIds, text);

        // Each local fragment needs a text range or a line number.
        Set<FragmentId> mappedFragments = new HashSet<>(rangesByFragment.keySet());
        mappedFragments.addAll(lineMappedFragments);
        require(mappedFragments.equals(fragmentIds), "Text fragments are missing mappings: " + representation.id());

        // Only fragments with text ranges can constrain a child range.
        for (FragmentId child : fragmentIds) {
            FragmentId parent = parentByFragment.get(child);
            if (parent != null && rangesByFragment.containsKey(parent) && rangesByFragment.containsKey(child)) {
                validateContainedRanges(rangesByFragment.get(parent), rangesByFragment.get(child));
            }
        }
    }

    /** Indexes each local fragment's ranges and checks the inclusive offsets against the rendered text. */
    private Map<FragmentId, List<TextRange>> indexTextRanges(Set<FragmentId> fragmentIds, TextContent text) {
        Map<FragmentId, List<TextRange>> rangesByFragment = new HashMap<>();
        for (FragmentTextMapping mapping : text.fragmentTextMappings()) {
            require(
                    fragmentIds.contains(mapping.fragmentId()),
                    "Text mapping uses a foreign fragment: " + mapping.fragmentId());
            require(
                    rangesByFragment.putIfAbsent(mapping.fragmentId(), mapping.ranges()) == null,
                    "Repeated text mapping: " + mapping.fragmentId());
            require(!mapping.ranges().isEmpty(), "Text mapping has no ranges: " + mapping.fragmentId());
            mapping.ranges()
                    .forEach(range -> require(
                            range.endOffset() < text.text().length(),
                            "Text range exceeds content: " + mapping.fragmentId()));
        }
        return rangesByFragment;
    }

    /** Checks that each line mapping names a local fragment and a line in the rendered text. */
    private Set<FragmentId> validateLineMappings(Set<FragmentId> fragmentIds, TextContent text) {
        Set<FragmentId> lineMappedFragments = new HashSet<>();
        int lineCount = text.text().split("\\r\\n|\\r|\\n", -1).length;
        for (FragmentLineNumberMapping lineMapping : text.lineNumberMappings()) {
            require(
                    fragmentIds.contains(lineMapping.fragmentId()),
                    "Line mapping uses a foreign fragment: " + lineMapping.fragmentId());
            require(
                    lineMappedFragments.add(lineMapping.fragmentId()),
                    "Repeated line mapping: " + lineMapping.fragmentId());
            require(
                    lineMapping.lineNumber() >= 1 && lineMapping.lineNumber() <= lineCount,
                    "Line mapping exceeds content: " + lineMapping.fragmentId());
        }
        return lineMappedFragments;
    }

    /** Text containment must agree with the recorded character ranges. */
    private void validateContainedRanges(List<TextRange> parentRanges, List<TextRange> childRanges) {
        for (TextRange child : childRanges) {
            boolean contained = parentRanges.stream()
                    .anyMatch(parent ->
                            parent.startOffset() <= child.startOffset() && parent.endOffset() >= child.endOffset());
            require(contained, "Child text range lies outside its parent");
        }
    }

    /**
     * Checks that the representation's tree and CONTAINS relations have the same parents and
     * children.
     */
    private void validateTree(
            Representation representation, TreeContent tree, Map<FragmentId, FragmentId> parentByFragment) {
        Set<FragmentId> fragmentIds = fragmentIds(representation);
        Set<FragmentId> visitedFragments = new HashSet<>();
        Map<FragmentId, FragmentId> treeParentByFragment = new HashMap<>();
        for (TreeNode root : tree.roots()) {
            validateTreeNode(root, fragmentIds, visitedFragments, treeParentByFragment);
        }
        require(visitedFragments.equals(fragmentIds), "Tree fragments are missing nodes: " + representation.id());
        Map<FragmentId, FragmentId> relationParentByFragment = new HashMap<>();
        for (FragmentId child : fragmentIds) {
            if (parentByFragment.containsKey(child)) {
                relationParentByFragment.put(child, parentByFragment.get(child));
            }
        }
        require(
                treeParentByFragment.equals(relationParentByFragment),
                "Tree and CONTAINS disagree: " + representation.id());
    }

    /** Repeated IDs are rejected even if they appear in separate branches of the tree. */
    private void validateTreeNode(
            TreeNode node,
            Set<FragmentId> fragmentIds,
            Set<FragmentId> visitedFragments,
            Map<FragmentId, FragmentId> parentByFragment) {
        require(fragmentIds.contains(node.fragmentId()), "Tree uses a foreign fragment: " + node.fragmentId());
        require(visitedFragments.add(node.fragmentId()), "Repeated tree node: " + node.fragmentId());
        for (TreeNode child : node.children()) {
            parentByFragment.put(child.fragmentId(), node.fragmentId());
            validateTreeNode(child, fragmentIds, visitedFragments, parentByFragment);
        }
    }

    /** Collects only this representation's IDs for local content checks. */
    private Set<FragmentId> fragmentIds(Representation representation) {
        return representation.fragments().stream().map(Fragment::id).collect(Collectors.toSet());
    }

    /** Reports a failed graph invariant without returning a partially valid trace. */
    private void require(boolean condition, String message) {
        if (!condition) {
            throw new TraceValidationException(message);
        }
    }
}
