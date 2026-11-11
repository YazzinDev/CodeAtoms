package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.ast.visitors;

import dev.yazzin.backend.nand2tetris.domain.model.fragment.JackFragmentType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.SourceOccurrence;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Optional;
import org.antlr.v4.runtime.ParserRuleContext;
import org.antlr.v4.runtime.Token;

/** Reports JACK source constructs and tracks their parents while the visitor builds the AST. */
final class JackSourceObservation {
    private final SourceDocument document;
    private final CompilationObserver observer;
    private final SourceOffsetIndex sourceOffsets;
    private final Deque<SourceOccurrence> ancestors = new ArrayDeque<>();

    /** Reuses one source index for all observed constructs in the document. */
    JackSourceObservation(SourceDocument document, CompilationObserver observer) {
        this.document = document;
        this.observer = observer;
        this.sourceOffsets = new SourceOffsetIndex(document.sourceCode());
    }

    /**
     * Reads the JACK source range of a complete parser rule and reports it with the supplied type.
     */
    void enterJackObservation(JackFragmentType type, ParserRuleContext context) {
        enterJackObservation(type, context.getStart(), context.getStop());
    }

    /** Reports a JACK source construct so the trace observer can create its JACK fragment. */
    void enterJackObservation(JackFragmentType type, Token start, Token end) {
        SourceSpan span = sourceOffsets
                .spanFromCodePoints(start.getStartIndex(), end.getStopIndex() + 1)
                .orElseThrow();
        SourceOccurrence occurrence = new SourceOccurrence(document, type, span);
        // peek() returns the current parent, or null when the stack is empty.
        Optional<SourceOccurrence> parent = Optional.ofNullable(ancestors.peek());
        // The trace observer adds parent CONTAINS child when this parent is present.
        observer.jackSourceObserved(occurrence, parent);
        // Nested constructs use this occurrence as their parent until its observation ends.
        ancestors.push(occurrence);
    }

    /** Reports a new AST node so the trace observer can create its AST fragment. */
    void observeAstNodeCreation(AstNode node) {
        observer.astNodeCreated(node);
    }

    /**
     * Reports a new AST node, connects it to the current JACK fragment and closes the JACK
     * observation.
     */
    void finishJackObservationWithAstNode(AstNode node) {
        observeAstNodeCreation(node);
        associateJackSourceWithAstNode(node);
        exitJackObservation();
    }

    /** Links the current JACK source construct to its AST node with MAPS_TO in the trace observer. */
    void associateJackSourceWithAstNode(AstNode node) {
        SourceOccurrence occurrence = ancestors.peek();
        observer.jackSourceAssociatedWithAstNode(occurrence, node);
    }

    /** Removes the finished construct so the enclosing construct becomes the current parent. */
    void exitJackObservation() {
        ancestors.pop();
    }
}
