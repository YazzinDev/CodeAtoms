package dev.yazzin.backend.pascal.domain.service.trace;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalTreeFragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.representation.Representation;
import dev.yazzin.backend.shared.domain.model.trace.representation.RepresentationId;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeContent;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TreeNode;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.antlr.v4.runtime.ParserRuleContext;
import org.antlr.v4.runtime.tree.ParseTree;
import org.antlr.v4.runtime.tree.TerminalNode;

/** Builds a Pascal parse-tree representation using the fragments collected for the original parser nodes. */
public final class PascalParseTreeRepresentationProjectionService {
    /** Projects parser nodes and grammar labels while preserving their collected fragment identities. */
    public Representation project(CollectedPascalCompilation collectedCompilation) {
        List<PascalTreeFragment> treeFragments =
                collectedCompilation.observations().treeFragments();
        Map<ParseTree, Fragment> fragmentsByNode = indexTreeFragments(treeFragments);
        ParseTree parseTree = collectedCompilation.compilationResult().parseTree();
        TreeNode treeRoot = projectNode(parseTree, fragmentsByNode);
        TreeContent treeContent = new TreeContent(List.of(treeRoot));
        List<Fragment> fragments =
                treeFragments.stream().map(PascalTreeFragment::fragment).toList();
        return new Representation(
                new RepresentationId("PASCAL_TREE"),
                "Parse Tree",
                treeContent,
                fragments,
                List.of(collectedCompilation.sourceDocument().sourceFileName()));
    }

    /** Keeps parser occurrences distinct even when their text and structure are equal. */
    private Map<ParseTree, Fragment> indexTreeFragments(List<PascalTreeFragment> treeFragments) {
        Map<ParseTree, Fragment> fragmentsByNode = new IdentityHashMap<>();
        for (PascalTreeFragment treeFragment : treeFragments) {
            fragmentsByNode.put(treeFragment.node(), treeFragment.fragment());
        }
        return fragmentsByNode;
    }

    /** Creates display nodes from the parser tree without creating fragments or relations. */
    private TreeNode projectNode(ParseTree parseTreeNode, Map<ParseTree, Fragment> fragmentsByNode) {
        Fragment fragment =
                Objects.requireNonNull(fragmentsByNode.get(parseTreeNode), "Parse-tree node was not observed");
        List<TreeNode> children = new ArrayList<>();
        for (int childIndex = 0; childIndex < parseTreeNode.getChildCount(); childIndex++) {
            ParseTree childNode = parseTreeNode.getChild(childIndex);
            TreeNode childTreeNode = projectNode(childNode, fragmentsByNode);
            children.add(childTreeNode);
        }
        return new TreeNode(fragment.id(), labelFor(parseTreeNode), children);
    }

    /** Shows source spelling for tokens and grammar names for parser rules. */
    private String labelFor(ParseTree parseTreeNode) {
        if (parseTreeNode instanceof TerminalNode terminalNode) {
            return terminalNode.getText();
        }
        ParserRuleContext ruleContext = (ParserRuleContext) parseTreeNode;
        return PascalParser.ruleNames[ruleContext.getRuleIndex()];
    }
}
