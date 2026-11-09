package dev.yazzin.backend.support.trace;

import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.fragment.AstFragmentType;
import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.domain.model.trace.relation.Relation;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.relation.RelationType;
import dev.yazzin.backend.domain.model.trace.representation.Representation;
import dev.yazzin.backend.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.domain.model.trace.representation.content.FragmentTextMapping;
import dev.yazzin.backend.domain.model.trace.representation.content.TextRange;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.domain.model.trace.representation.content.TreeNode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Small constructor inputs for copy and immutability checks, independent of transport fixtures. */
public final class TraceCollectionTestFactory {
    private static final FragmentId ROOT_FRAGMENT = new FragmentId("ROOT");
    private static final FragmentId CHILD_FRAGMENT = new FragmentId("CHILD");
    private static final RelationId CONTAINMENT = new RelationId("ROOT_CONTAINS_CHILD");
    private static final String TREE_LABEL = "Contract node";

    private TraceCollectionTestFactory() {}

    /**
     * Returns a minimal AST trace and its original lists, which tests can clear after construction.
     */
    public static MutableTraceLists traceWithMutableLists() {
        Representation representation = representationWithSequenceNumber(0);
        List<Representation> representations = new ArrayList<>(List.of(representation));
        List<Relation> relations =
                new ArrayList<>(List.of(relationWithMutableSources().relation()));
        return new MutableTraceLists(
                new CompilationTrace(representations, relations, List.of()), representations, relations);
    }

    /**
     * Creates a small AST representation. Sequence-number validity is enforced by its constructor.
     */
    public static Representation representationWithSequenceNumber(int sequenceNumber) {
        return new Representation(
                new RepresentationId(JackCompilationStages.AST),
                JackCompilationStages.AST,
                sequenceNumber,
                new TreeContent(List.of(treeWithMutableChildren().treeNode())),
                List.of(
                        new Fragment(ROOT_FRAGMENT, AstFragmentType.STATEMENT_BLOCK_NODE),
                        new Fragment(CHILD_FRAGMENT, AstFragmentType.INTEGER_CONSTANT_NODE)),
                Optional.empty());
    }

    /** Keeps the original, nonempty child list accessible to test the node's defensive copy. */
    public static MutableTreeChildren treeWithMutableChildren() {
        TreeNode child = new TreeNode(CHILD_FRAGMENT, TREE_LABEL, List.of());
        List<TreeNode> children = new ArrayList<>(List.of(child));
        return new MutableTreeChildren(new TreeNode(ROOT_FRAGMENT, TREE_LABEL, children), children);
    }

    /** Supplies one containment relation and its mutable source set for copy and getter checks. */
    public static MutableRelationSources relationWithMutableSources() {
        Set<FragmentId> sources = new HashSet<>(Set.of(ROOT_FRAGMENT));
        Relation relation = new Relation(CONTAINMENT, RelationType.CONTAINS, sources, Set.of(CHILD_FRAGMENT));
        return new MutableRelationSources(relation, sources);
    }

    /** Uses a single-character range so clearing the original list must leave a visible mapping. */
    public static MutableTextRanges textMappingWithMutableRanges() {
        List<TextRange> ranges = new ArrayList<>(List.of(new TextRange(0, 0)));
        return new MutableTextRanges(new FragmentTextMapping(ROOT_FRAGMENT, ranges), ranges);
    }

    /** Bundles the constructed trace with the mutable lists passed to its constructor. */
    public record MutableTraceLists(
            CompilationTrace trace, List<Representation> representations, List<Relation> relations) {}

    /** The child list deliberately remains mutable. The tree node must hold its own copy. */
    public record MutableTreeChildren(TreeNode treeNode, List<TreeNode> children) {}

    /** The source set deliberately remains mutable. The relation must hold its own copy. */
    public record MutableRelationSources(Relation relation, Set<FragmentId> sources) {}

    /** The range list deliberately remains mutable. The mapping must hold its own copy. */
    public record MutableTextRanges(FragmentTextMapping textMapping, List<TextRange> ranges) {}
}
