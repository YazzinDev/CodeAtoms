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

/** Checks complete trace structure before it crosses the Application success boundary. */
public final class CompilationTraceValidationService {
    /** Rejects missing fragments, invalid ranges and inconsistent hierarchies as internal errors. */
    public void validate(CompilationTrace trace) {
        Set<String> identifiers = new HashSet<>();
        Map<FragmentId, Representation> owners = indexRepresentations(trace, identifiers);
        Map<FragmentId, FragmentId> parents = new HashMap<>();
        for (Relation relation : trace.relations()) {
            require(
                    identifiers.add(relation.id().value()),
                    "Duplicate ID: " + relation.id().value());
            validateRelation(relation, owners, parents);
        }
        validateAcyclic(parents);
        validateOptimizationSteps(trace, owners);
        for (Representation representation : trace.representations()) {
            switch (representation.content()) {
                case TextContent text -> validateText(representation, text, parents);
                case TreeContent tree -> validateTree(representation, tree, parents);
            }
        }
    }

    /** Checks optimization states and relations without depending on compiler-specific stages. */
    private void validateOptimizationSteps(CompilationTrace trace, Map<FragmentId, Representation> owners) {
        Map<RepresentationId, Representation> representations = trace.representations().stream()
                .collect(Collectors.toMap(Representation::id, representation -> representation));
        Map<RelationId, Relation> relations =
                trace.relations().stream().collect(Collectors.toMap(Relation::id, relation -> relation));
        Set<RelationId> usedRelations = new HashSet<>();
        Map<String, OptimizationStep> previousStepBySource = new HashMap<>();
        for (OptimizationStep step : trace.optimizationSteps()) {
            validateOptimizationStep(step, representations, relations, owners);
            require(usedRelations.add(step.relationId()), "Optimization relation is reused: " + step.relationId());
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
                require(usedRelations.contains(relation.id()), "Optimization relation has no step: " + relation.id());
            }
        }
    }

    /** Checks that a step's representations and relation belong to the same source and states. */
    private void validateOptimizationStep(
            OptimizationStep step,
            Map<RepresentationId, Representation> representations,
            Map<RelationId, Relation> relations,
            Map<FragmentId, Representation> owners) {
        for (RepresentationId representationId : step.beforeRepresentationIds()) {
            requireOptimizationRepresentation(representations, representationId, step.sourceFile());
        }
        for (RepresentationId representationId : step.afterRepresentationIds()) {
            requireOptimizationRepresentation(representations, representationId, step.sourceFile());
        }
        Relation relation = relations.get(step.relationId());
        require(relation != null && relation.type() == RelationType.OPTIMIZED_TO, "Invalid optimization relation");
        require(
                relation.sources().stream()
                        .allMatch(fragment -> owners.get(fragment) != null
                                && step.beforeRepresentationIds()
                                        .contains(owners.get(fragment).id())),
                "Optimization source belongs to another state");
        require(
                relation.targets().stream()
                        .allMatch(fragment -> owners.get(fragment) != null
                                && step.afterRepresentationIds()
                                        .contains(owners.get(fragment).id())),
                "Optimization target belongs to another state");
    }

    /** Rejects absent or foreign state references before checking the relation. */
    private void requireOptimizationRepresentation(
            Map<RepresentationId, Representation> representations,
            RepresentationId representationId,
            String sourceFile) {
        Representation representation = representations.get(representationId);
        require(representation != null, "Unknown optimization representation: " + representationId);
        require(representation.sources().contains(sourceFile), "Optimization source file mismatch");
    }

    /** Builds ownership once so relations cannot silently cross representation boundaries. */
    private Map<FragmentId, Representation> indexRepresentations(CompilationTrace trace, Set<String> identifiers) {
        Map<FragmentId, Representation> owners = new HashMap<>();
        for (Representation representation : trace.representations()) {
            require(
                    identifiers.add(representation.id().value()),
                    "Duplicate ID: " + representation.id().value());
            for (Fragment fragment : representation.fragments()) {
                require(
                        identifiers.add(fragment.id().value()),
                        "Duplicate ID: " + fragment.id().value());
                owners.put(fragment.id(), representation);
            }
        }
        return owners;
    }

    /** Separates local containment from cross-representation transformations. */
    private void validateRelation(
            Relation relation, Map<FragmentId, Representation> owners, Map<FragmentId, FragmentId> parents) {
        require(!relation.sources().isEmpty(), "Relation has no sources: " + relation.id());
        require(
                !relation.targets().isEmpty() || relation.type() == RelationType.OPTIMIZED_TO,
                "Relation has no targets: " + relation.id());
        relation.sources().forEach(source -> require(owners.containsKey(source), "Unknown source: " + source));
        relation.targets().forEach(target -> require(owners.containsKey(target), "Unknown target: " + target));
        if (relation.type() == RelationType.CONTAINS) {
            validateContainment(relation, owners, parents);
            return;
        }
        for (FragmentId source : relation.sources()) {
            for (FragmentId target : relation.targets()) {
                require(
                        owners.get(source) != owners.get(target),
                        "Transformation stays in one representation: " + relation.id());
            }
        }
    }

    /** Each contained fragment has one direct parent in the same representation. */
    private void validateContainment(
            Relation relation, Map<FragmentId, Representation> owners, Map<FragmentId, FragmentId> parents) {
        require(relation.sources().size() == 1, "CONTAINS needs one parent: " + relation.id());
        FragmentId parent = relation.sources().iterator().next();
        for (FragmentId child : relation.targets()) {
            require(owners.get(parent) == owners.get(child), "CONTAINS crosses representations: " + relation.id());
            require(!parent.equals(child), "Fragment contains itself: " + parent);
            require(parents.putIfAbsent(child, parent) == null, "Repeated containment parent for: " + child);
        }
    }

    /** Walking parent chains also catches cycles that do not start at a representation root. */
    private void validateAcyclic(Map<FragmentId, FragmentId> parents) {
        Set<FragmentId> checked = new HashSet<>();
        for (FragmentId child : parents.keySet()) {
            Set<FragmentId> path = new HashSet<>();
            FragmentId ancestor = child;
            while (ancestor != null && !checked.contains(ancestor)) {
                require(path.add(ancestor), "Containment cycle at: " + ancestor);
                ancestor = parents.get(ancestor);
            }
            checked.addAll(path);
        }
    }

    /** Requires a complete local mapping and bounds every inclusive range by its actual text. */
    private void validateText(Representation representation, TextContent text, Map<FragmentId, FragmentId> parents) {
        Set<FragmentId> fragmentIds = fragmentIds(representation);
        Map<FragmentId, List<TextRange>> ranges = new HashMap<>();
        for (FragmentTextMapping mapping : text.fragmentTextMappings()) {
            require(
                    fragmentIds.contains(mapping.fragmentId()),
                    "Text mapping uses a foreign fragment: " + mapping.fragmentId());
            require(
                    ranges.putIfAbsent(mapping.fragmentId(), mapping.ranges()) == null,
                    "Repeated text mapping: " + mapping.fragmentId());
            require(!mapping.ranges().isEmpty(), "Text mapping has no ranges: " + mapping.fragmentId());
            mapping.ranges()
                    .forEach(range -> require(
                            range.endOffset() < text.text().length(),
                            "Text range exceeds content: " + mapping.fragmentId()));
        }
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
        Set<FragmentId> mappedFragments = new HashSet<>(ranges.keySet());
        mappedFragments.addAll(lineMappedFragments);
        require(mappedFragments.equals(fragmentIds), "Text fragments are missing mappings: " + representation.id());
        for (FragmentId child : fragmentIds) {
            FragmentId parent = parents.get(child);
            if (parent != null && ranges.containsKey(parent) && ranges.containsKey(child)) {
                validateContainedRanges(ranges.get(parent), ranges.get(child));
            }
        }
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
    private void validateTree(Representation representation, TreeContent tree, Map<FragmentId, FragmentId> parents) {
        Set<FragmentId> fragmentIds = fragmentIds(representation);
        Set<FragmentId> visited = new HashSet<>();
        Map<FragmentId, FragmentId> treeParents = new HashMap<>();
        for (TreeNode root : tree.roots()) validateTreeNode(root, fragmentIds, visited, treeParents);
        require(visited.equals(fragmentIds), "Tree fragments are missing nodes: " + representation.id());
        Map<FragmentId, FragmentId> relationParents = new HashMap<>();
        fragmentIds.forEach(child -> {
            if (parents.containsKey(child)) relationParents.put(child, parents.get(child));
        });
        require(treeParents.equals(relationParents), "Tree and CONTAINS disagree: " + representation.id());
    }

    /** Repeated IDs are rejected even if they appear in separate branches of the tree. */
    private void validateTreeNode(
            TreeNode node, Set<FragmentId> fragmentIds, Set<FragmentId> visited, Map<FragmentId, FragmentId> parents) {
        require(fragmentIds.contains(node.fragmentId()), "Tree uses a foreign fragment: " + node.fragmentId());
        require(visited.add(node.fragmentId()), "Repeated tree node: " + node.fragmentId());
        for (TreeNode child : node.children()) {
            parents.put(child.fragmentId(), node.fragmentId());
            validateTreeNode(child, fragmentIds, visited, parents);
        }
    }

    /** Collects only this representation's IDs for local content checks. */
    private Set<FragmentId> fragmentIds(Representation representation) {
        return representation.fragments().stream().map(Fragment::id).collect(Collectors.toSet());
    }

    /** Reports a failed graph invariant without returning a partially valid trace. */
    private void require(boolean condition, String message) {
        if (!condition) throw new TraceValidationException(message);
    }
}
