package dev.yazzin.backend.pascal.domain.observation.trace;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.antlr.v4.runtime.ParserRuleContext;
import org.antlr.v4.runtime.Token;
import org.antlr.v4.runtime.tree.ParseTree;
import org.antlr.v4.runtime.tree.TerminalNode;
import org.assertj.core.api.AbstractAssert;

/** Checks source roles, text ranges and containment in one Pascal observation snapshot. */
final class PascalCompilationObservationsAssert
        extends AbstractAssert<PascalCompilationObservationsAssert, PascalCompilationObservations> {
    private final String sourceCode;

    private PascalCompilationObservationsAssert(
            PascalCompilationObservations observations, SourceDocument sourceDocument) {
        super(observations, PascalCompilationObservationsAssert.class);
        sourceCode = sourceDocument.sourceCode();
    }

    /** Starts assertions on the observed fragments of one submitted source document. */
    static PascalCompilationObservationsAssert assertThatPascalObservations(
            PascalCompilationObservations observations, SourceDocument sourceDocument) {
        return new PascalCompilationObservationsAssert(observations, sourceDocument);
    }

    /** Checks every occurrence of a role so duplicate fragments and missing declarations are visible. */
    PascalCompilationObservationsAssert hasSourceTexts(PascalFragmentType fragmentType, String... expectedTexts) {
        isNotNull();
        assertThat(actual.sourceFragments())
                .filteredOn(sourceFragment -> sourceFragment.fragment().type() == fragmentType)
                .extracting(sourceFragment -> sourceText(sourceFragment.span()))
                .as("source occurrences of %s", fragmentType)
                .containsExactly(expectedTexts);
        return this;
    }

    /** Distinguishes equal identifier spellings by their exact source positions. */
    PascalCompilationObservationsAssert hasSourceSpans(PascalFragmentType fragmentType, SourceSpan... expectedSpans) {
        isNotNull();
        assertThat(actual.sourceFragments())
                .filteredOn(sourceFragment -> sourceFragment.fragment().type() == fragmentType)
                .extracting(PascalTextFragment::span)
                .as("source positions of %s", fragmentType)
                .containsExactly(expectedSpans);
        return this;
    }

    /** Checks all source roles that share one exact range. */
    PascalCompilationObservationsAssert hasSourceRolesAtSpan(SourceSpan span, PascalFragmentType... fragmentTypes) {
        assertThat(actual.sourceFragments())
                .filteredOn(sourceFragment -> sourceFragment.span().equals(span))
                .extracting(sourceFragment -> sourceFragment.fragment().type())
                .containsExactly(fragmentTypes);
        return this;
    }

    /** Reads the observed inclusive UTF-16 span from the submitted text. */
    private String sourceText(SourceSpan sourceSpan) {
        return sourceCode.substring(sourceSpan.startOffset(), sourceSpan.endOffset() + 1);
    }

    /** Compares displayed nodes with the parser's complete tree in traversal order. */
    PascalCompilationObservationsAssert hasCompleteParseTree(ParseTree parseTree) {
        List<ParseTree> expectedNodes = new ArrayList<>();
        collectParseTreeNodes(parseTree, expectedNodes);
        assertThat(actual.treeFragments())
                .extracting(PascalTreeFragment::node)
                .containsExactlyElementsOf(expectedNodes);
        return this;
    }

    /** Requires a source mapping for every parser node that covers source text. */
    PascalCompilationObservationsAssert hasSourceMappingsForNodesWithText() {
        Set<FragmentId> sourceIds = actual.sourceFragments().stream()
                .map(sourceFragment -> sourceFragment.fragment().id())
                .collect(Collectors.toSet());
        Set<FragmentId> mappedTreeIds = actual.relations().stream()
                .filter(relation -> relation.type() == RelationType.MAPS_TO)
                .filter(relation -> relation.sources().stream().anyMatch(sourceIds::contains))
                .flatMap(relation -> relation.targets().stream())
                .collect(Collectors.toSet());
        for (PascalTreeFragment treeFragment : actual.treeFragments()) {
            if (hasSourceText(treeFragment.node())) {
                assertThat(mappedTreeIds).contains(treeFragment.fragment().id());
            } else {
                assertThat(mappedTreeIds).doesNotContain(treeFragment.fragment().id());
            }
        }
        return this;
    }

    /** Detects empty rules and EOF without assigning them fictional source characters. */
    private boolean hasSourceText(ParseTree syntaxNode) {
        Token startToken;
        Token stopToken;
        if (syntaxNode instanceof TerminalNode terminal) {
            startToken = terminal.getSymbol();
            stopToken = startToken;
        } else {
            ParserRuleContext context = (ParserRuleContext) syntaxNode;
            startToken = context.getStart();
            stopToken = context.getStop();
        }
        return startToken.getStartIndex() >= 0 && stopToken.getStopIndex() >= startToken.getStartIndex();
    }

    /** Visits nodes in source order to check that no parser nodes are omitted. */
    private void collectParseTreeNodes(ParseTree syntaxNode, List<ParseTree> collectedNodes) {
        collectedNodes.add(syntaxNode);
        for (int childIndex = 0; childIndex < syntaxNode.getChildCount(); childIndex++) {
            collectParseTreeNodes(syntaxNode.getChild(childIndex), collectedNodes);
        }
    }
}
