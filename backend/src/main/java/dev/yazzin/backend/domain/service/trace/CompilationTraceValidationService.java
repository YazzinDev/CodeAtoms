package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.exception.trace.TraceValidationException;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.Stage;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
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
        validateSourceStates(trace);
        validateOptimizationSteps(trace, owners);
        for (Representation representation : trace.representations()) {
            switch (representation.content()) {
                case TextContent text -> validateText(representation, text, parents);
                case TreeContent tree -> validateTree(representation, tree, parents);
            }
        }
    }

    /** Checks step references and fragment ownership without inferring changes from text. */
    private void validateOptimizationSteps(CompilationTrace trace, Map<FragmentId, Representation> owners) {
        // Resolve each step's states and relation without searching the trace again.
        Map<RepresentationId, Representation> representations = trace.representations().stream()
                .collect(Collectors.toMap(Representation::id, representation -> representation));
        Map<RelationId, Relation> relations =
                trace.relations().stream().collect(Collectors.toMap(Relation::id, relation -> relation));

        // Relations are unique to a step and histories advance independently per source.
        Set<RelationId> usedRelations = new HashSet<>();
        Map<String, OptimizationStep> previousBySource = new HashMap<>();
        for (OptimizationStep step : trace.optimizationSteps()) {
            validateOptimizationStep(step, representations, relations, owners);
            require(usedRelations.add(step.relationId()), "Optimization relation is reused: " + step.relationId());
            OptimizationStep previous = previousBySource.put(step.sourceFile(), step);

            // The first step starts at the original AST. Later steps follow the previous state.
            if (previous != null) {
                require(
                        previous.afterAst().equals(step.beforeAst())
                                && previous.afterJack().equals(step.beforeJack()),
                        "Optimization states are not consecutive for " + step.sourceFile());
            } else {
                require(
                        representations.get(step.beforeAst()).stage() == Stage.AST,
                        "First optimization must start at original AST");
            }
        }

        // Every optimization relation must appear in the history.
        for (Relation relation : trace.relations()) {
            if (relation.type() == RelationType.OPTIMIZED_TO) {
                require(usedRelations.contains(relation.id()), "Optimization relation has no step: " + relation.id());
            }
        }

        // Optimized states must not extend beyond the recorded history.
        for (Representation representation : trace.representations()) {
            if (representation.stage() != Stage.OPTIMIZED_AST && representation.stage() != Stage.OPTIMIZED_JACK) {
                continue;
            }
            OptimizationStep lastStep = representation.sourceFile().map(previousBySource::get).orElse(null);
            if (lastStep != null) {
                int lastSequence = representations.get(lastStep.afterAst()).sequenceNumber();
                require(representation.sequenceNumber() <= lastSequence, "Optimization history ends before its final state");
            } else if (representation.sourceFile().isPresent()) {
                // A source without steps can still have one unchanged optimized state.
                String sourceFile = representation.sourceFile().orElseThrow();
                trace.representations().stream()
                        .filter(candidate -> candidate.stage() == Stage.AST
                                && candidate.sourceFile().filter(sourceFile::equals).isPresent())
                        .findFirst()
                        .ifPresent(original -> require(representation.sequenceNumber() <= original.sequenceNumber() + 1,
                                "Optimization history ends before its final state"));
            }
        }
    }

    /** A source has only one representation per stage and state. */
    private void validateSourceStates(CompilationTrace trace) {
        Set<SourceState> states = new HashSet<>();
        for (Representation representation : trace.representations()) {
            if (representation.sourceFile().isEmpty() || !isSourceState(representation.stage())) {
                continue;
            }
            // Original AST and JACK each occur once, independent of their sequence number.
            int sequence = representation.stage() == Stage.AST || representation.stage() == Stage.JACK
                    ? 0
                    : representation.sequenceNumber();
            SourceState state = new SourceState(
                    representation.sourceFile().orElseThrow(), representation.stage(), sequence);
            require(states.add(state), "Duplicate source state: " + state);
        }
    }

    /** Limits state uniqueness to the source and optimization representations. */
    private boolean isSourceState(Stage stage) {
        return stage == Stage.JACK || stage == Stage.AST || stage == Stage.OPTIMIZED_JACK || stage == Stage.OPTIMIZED_AST;
    }

    private record SourceState(String sourceFile, Stage stage, int sequenceNumber) {}

    /** Requires each step to refer to its own source, matching twin states and actual rewrite relation. */
    private void validateOptimizationStep(
            OptimizationStep step,
            Map<RepresentationId, Representation> representations,
            Map<RelationId, Relation> relations,
            Map<FragmentId, Representation> owners) {
        Representation beforeAst =
                requireOptimizationRepresentation(representations, step.beforeAst(), step.sourceFile());
        Representation beforeJack =
                requireOptimizationRepresentation(representations, step.beforeJack(), step.sourceFile());
        Representation afterAst =
                requireOptimizationRepresentation(representations, step.afterAst(), step.sourceFile());
        Representation afterJack =
                requireOptimizationRepresentation(representations, step.afterJack(), step.sourceFile());

        // A step starts at the original views or a matching optimized pair.
        require(
                (beforeAst.stage() == Stage.AST && beforeJack.stage() == Stage.JACK)
                        || (beforeAst.stage() == Stage.OPTIMIZED_AST
                                && beforeJack.stage() == Stage.OPTIMIZED_JACK
                                && beforeAst.sequenceNumber() == beforeJack.sequenceNumber()),
                "Invalid optimization before state");

        // The resulting views share the next AST state sequence.
        require(
                afterAst.stage() == Stage.OPTIMIZED_AST
                        && afterJack.stage() == Stage.OPTIMIZED_JACK
                        && afterAst.sequenceNumber() == afterJack.sequenceNumber()
                        && afterAst.sequenceNumber() == beforeAst.sequenceNumber() + 1,
                "Invalid optimization after state");

        // The relation must connect fragments owned by these exact AST states.
        Relation relation = relations.get(step.relationId());
        require(relation != null && relation.type() == RelationType.OPTIMIZED_TO, "Invalid optimization relation");
        require(
                relation.sources().stream().allMatch(fragment -> owners.get(fragment) == beforeAst),
                "Optimization source belongs to another state");
        require(
                relation.targets().stream().allMatch(fragment -> owners.get(fragment) == afterAst),
                "Optimization target belongs to another state");
    }

    /** Rejects absent or foreign state references before checking the relation. */
    private Representation requireOptimizationRepresentation(
            Map<RepresentationId, Representation> representations,
            RepresentationId representationId,
            String sourceFile) {
        Representation representation = representations.get(representationId);
        require(representation != null, "Unknown optimization representation: " + representationId);
        require(
                representation.sourceFile().filter(sourceFile::equals).isPresent(),
                "Optimization source file mismatch");
        return representation;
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
        for (FragmentTextMapping mapping : text.fragmentMappings()) {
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
        require(ranges.keySet().equals(fragmentIds), "Text fragments are missing mappings: " + representation.id());
        for (FragmentId child : fragmentIds) {
            FragmentId parent = parents.get(child);
            if (parent != null) validateContainedRanges(ranges.get(parent), ranges.get(child));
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
