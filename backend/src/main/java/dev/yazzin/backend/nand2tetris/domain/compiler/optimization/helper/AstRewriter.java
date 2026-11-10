package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstNodeCorrespondence;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import lombok.NonNull;

/** Applies one selected AST replacement and records the class snapshots and node correspondences for its history step. */
public final class AstRewriter {
    /** Uses the caller's path from class root through selected node to preserve earlier snapshots without searching. */
    public Optional<AstOptimizationStep> rewrite(
            @NonNull List<AstNode> nodePath,
            @NonNull OptimizationRule rule,
            @NonNull String explanation,
            @NonNull AstRewrite rewrite) {
        nodePath = List.copyOf(nodePath);
        ClassNode originalClassNode = validateNodePath(nodePath, rewrite.originalNode());
        if (isUnchanged(rewrite)) {
            return Optional.empty();
        }

        Map<AstNode, AstNode> rebuiltAncestors = new IdentityHashMap<>();
        ClassNode optimizedClassNode = rebuildClass(nodePath, rewrite, rebuiltAncestors);
        List<AstNodeCorrespondence> nodeCorrespondences = buildRetainedAndRebuiltNodeMappings(
                originalClassNode, optimizedClassNode, rebuiltAncestors, rewrite.originalNode());
        AstOptimizationStep step = new AstOptimizationStep(
                rule, explanation, originalClassNode, optimizedClassNode, rewrite, nodeCorrespondences);
        return Optional.of(step);
    }

    /** Checks only the supplied path's endpoints and direct child links so an invalid path cannot rebuild another tree. */
    private ClassNode validateNodePath(List<AstNode> nodePath, AstNode selectedNode) {
        if (nodePath.size() < 2 || !(nodePath.getFirst() instanceof ClassNode originalClassNode)) {
            throw new IllegalArgumentException("the node path must start with a class and include the selected node");
        }
        if (nodePath.getLast() != selectedNode) {
            throw new IllegalArgumentException("the node path must end with the selected node object");
        }
        for (int index = 0; index < nodePath.size() - 1; index++) {
            AstNode parentNode = nodePath.get(index);
            AstNode childNode = nodePath.get(index + 1);
            if (parentNode.children().stream().noneMatch(child -> child == childNode)) {
                throw new IllegalArgumentException("each node in the path must be a direct child of the previous node");
            }
        }
        return originalClassNode;
    }

    /** Equal replacement trees do not change the program and therefore do not create history entries. */
    private boolean isUnchanged(AstRewrite rewrite) {
        List<? extends AstNode> replacementNodes = rewrite.replacementNodes();
        return replacementNodes.size() == 1 && rewrite.originalNode().equals(replacementNodes.getFirst());
    }

    /** Builds a new class while keeping unchanged nodes from the original class. */
    private ClassNode rebuildClass(List<AstNode> nodePath, AstRewrite rewrite, Map<AstNode, AstNode> rebuiltAncestors) {
        List<? extends AstNode> childrenToInsert = rewrite.replacementNodes();

        // The selected node is at size - 1. Start at size - 2 to rebuild its parent first.
        for (int index = nodePath.size() - 2; index >= 0; index--) {
            // Index 0 is the class, which must also be rebuilt with its new child.
            AstNode originalParent = nodePath.get(index);
            AstNode childToRemove = nodePath.get(index + 1);
            AstNode rebuiltParent = AstParentRebuilder.rebuild(originalParent, childToRemove, childrenToInsert);

            // Save the old and new parents so the step can link them later.
            rebuiltAncestors.put(originalParent, rebuiltParent);

            // Insert the rebuilt parent into its own parent on the next iteration.
            childrenToInsert = List.of(rebuiltParent);
        }
        return (ClassNode) childrenToInsert.getFirst();
    }

    /** Builds mappings for retained nodes and rebuilt ancestors so the trace can link class states. */
    private List<AstNodeCorrespondence> buildRetainedAndRebuiltNodeMappings(
            ClassNode originalClassNode,
            ClassNode optimizedClassNode,
            Map<AstNode, AstNode> rebuiltAncestors,
            AstNode replacedNode) {
        // Find the same node objects in the new class so retained nodes can link to themselves.
        Set<AstNode> resultingNodes = Collections.newSetFromMap(new IdentityHashMap<>());
        collectNodes(optimizedClassNode, resultingNodes);

        // Walk the old class in order and keep the replaced root separate in the rewrite.
        List<AstNodeCorrespondence> nodeCorrespondences = new ArrayList<>();
        appendOriginalSubtreeMappings(
                originalClassNode, replacedNode, resultingNodes, rebuiltAncestors, nodeCorrespondences);
        return List.copyOf(nodeCorrespondences);
    }

    /** Records the objects present in this result so shared immutable nodes retain their correspondence. */
    private void collectNodes(AstNode currentNode, Set<AstNode> resultingNodes) {
        resultingNodes.add(currentNode);
        for (AstNode childNode : currentNode.children()) {
            collectNodes(childNode, resultingNodes);
        }
    }

    /** Appends mappings in original tree order while leaving the transformed root to the rewrite. */
    private void appendOriginalSubtreeMappings(
            AstNode originalNode,
            AstNode transformedRoot,
            Set<AstNode> resultingNodes,
            Map<AstNode, AstNode> rebuiltAncestors,
            List<AstNodeCorrespondence> nodeCorrespondences) {
        AstNode resultingNode = rebuiltAncestors.get(originalNode);
        if (resultingNode == null && resultingNodes.contains(originalNode)) {
            resultingNode = originalNode;
        }
        if (resultingNode != null && originalNode != transformedRoot) {
            nodeCorrespondences.add(new AstNodeCorrespondence(originalNode, resultingNode));
        }
        for (AstNode childNode : originalNode.children()) {
            appendOriginalSubtreeMappings(
                    childNode, transformedRoot, resultingNodes, rebuiltAncestors, nodeCorrespondences);
        }
    }
}
