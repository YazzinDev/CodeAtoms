package dev.yazzin.backend.pascal.domain.observation.compiler;

import dev.yazzin.backend.pascal.domain.model.PascalRenderedTemplate;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import java.util.List;
import org.antlr.v4.runtime.tree.ParseTree;

/** Receives the checked parse tree and rendered Jasmin ranges of one Pascal compilation. */
public interface PascalCompilationObserver {
    /** Reports the original source and its checked nodes before code generation. */
    void pascalParseTreeObserved(SourceDocument sourceDocument, ParseTree parseTree);

    /** Reports template occurrences from the render that produced the complete Jasmin text. */
    void jasminRendered(String jasmin, List<PascalRenderedTemplate> renderedTemplates);
}
