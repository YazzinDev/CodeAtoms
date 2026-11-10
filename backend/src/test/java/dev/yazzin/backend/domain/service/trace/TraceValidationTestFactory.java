package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.fragment.*;
import dev.yazzin.backend.domain.model.trace.relation.*;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.model.trace.representation.content.*;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Small independent graphs whose invalid boundaries are controlled by each test. */
final class TraceValidationTestFactory {
    static final FragmentId PARENT = new FragmentId("J_PARENT");
    static final FragmentId CHILD = new FragmentId("J_CHILD");
    static final FragmentId THIRD = new FragmentId("J_THIRD");
    static final FragmentId VM = new FragmentId("V_INSTRUCTION");

    private TraceValidationTestFactory() {}

    /** Creates three local text fragments and a VM target for relation tests. */
    static CompilationTrace textTrace(List<Relation> relations) {
        TextRange full = new TextRange(0, 2);
        TextRange inner = new TextRange(1, 1);
        Representation jack = textRepresentation(full, inner, true);
        Fragment instruction = new Fragment(VM, VmFragmentType.RETURN_INSTRUCTION);
        FragmentTextMapping mapping = new FragmentTextMapping(VM, List.of(new TextRange(0, 5)));
        TextContent content = new TextContent("return\n", List.of(mapping), List.of(), Optional.empty());
        Representation vm = new Representation(
                new RepresentationId("VM_MAIN"),
                JackCompilationStages.VM,
                "VM",
                2,
                content,
                List.of(instruction),
                List.of("Main.jack"));
        return new CompilationTrace(List.of(jack, vm), relations, List.of());
    }

    /** Supplies independently chosen parent/child bounds and an optionally missing child mapping. */
    static Representation textRepresentation(TextRange parentRange, TextRange childRange, boolean includeChildMapping) {
        List<Fragment> fragments = List.of(
                new Fragment(PARENT, JackFragmentType.STATEMENT_BLOCK),
                new Fragment(CHILD, JackFragmentType.INTEGER_CONSTANT),
                new Fragment(THIRD, JackFragmentType.INTEGER_CONSTANT));
        FragmentTextMapping parent = new FragmentTextMapping(PARENT, List.of(parentRange));
        FragmentTextMapping child = new FragmentTextMapping(CHILD, List.of(childRange));
        FragmentTextMapping third = new FragmentTextMapping(THIRD, List.of(new TextRange(2, 2)));
        TextContent content = new TextContent(
                "abc",
                includeChildMapping ? List.of(parent, child, third) : List.of(parent, third),
                List.of(),
                Optional.empty());
        return new Representation(
                new RepresentationId("JACK_MAIN"),
                JackCompilationStages.JACK,
                "Jack",
                0,
                content,
                fragments,
                List.of("Main.jack"));
    }

    /**
     * Uses a real tree with a parent and child so omitted or reversed relation edges are detectable.
     */
    static CompilationTrace treeTrace(List<Relation> relations) {
        Fragment parent = new Fragment(PARENT, AstFragmentType.RETURN_STATEMENT_NODE);
        Fragment child = new Fragment(CHILD, AstFragmentType.INTEGER_CONSTANT_NODE);
        TreeNode leaf = new TreeNode(CHILD, "Integer 1", List.of());
        TreeNode root = new TreeNode(PARENT, "Return", List.of(leaf));
        TreeContent content = new TreeContent(List.of(root));
        Representation ast = new Representation(
                new RepresentationId("AST_MAIN"),
                JackCompilationStages.AST,
                "AST",
                1,
                content,
                List.of(parent, child),
                List.of("Main.jack"));
        return new CompilationTrace(List.of(ast), relations, List.of());
    }

    /**
     * Assigns explicit test IDs so duplicate-ID scenarios are independent of production numbering.
     */
    static Relation relation(String relationId, RelationType type, FragmentId source, FragmentId target) {
        return new Relation(new RelationId(relationId), type, Set.of(source), Set.of(target));
    }
}
