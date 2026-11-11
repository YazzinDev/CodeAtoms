package dev.yazzin.backend.pascal.domain.compiler;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.pascal.domain.model.PascalRenderedTemplate;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.List;
import org.antlr.v4.runtime.ParserRuleContext;
import org.antlr.v4.runtime.tree.ParseTree;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.stringtemplate.v4.InstanceScope;
import org.stringtemplate.v4.ST;
import org.stringtemplate.v4.STGroupFile;
import org.stringtemplate.v4.debug.EvalTemplateEvent;

@DisplayName("Pascal template source occurrences")
class PascalTemplateObserverTest {
    @Test
    @DisplayName("Rendered templates retain their definition name for fragment classification")
    void retainsTemplateDefinitionName() {
        // Arrange
        PascalTemplateObserver pascalTemplateObserver = new PascalTemplateObserver();
        STGroupFile templates = new STGroupFile("templates/pascal/pascal_codegen.stg");
        ST template = templates.getInstanceOf("constant");

        // Act
        PascalRenderedTemplate renderedTemplate = renderObservedTemplate(pascalTemplateObserver, template);

        // Assert
        assertThat(renderedTemplate.templateName()).isEqualTo("/constant");
    }

    @Test
    @DisplayName("Keeps a repeatedly reported source node only once")
    void retainsRepeatedNodeOnce() {
        // Arrange
        PascalTemplateObserver pascalTemplateObserver = new PascalTemplateObserver();
        ParseTree sourceNode = new ParserRuleContext();
        ST template = new ST("output");

        // Act
        pascalTemplateObserver.templateAssociated(sourceNode, template);
        pascalTemplateObserver.templateAssociated(sourceNode, template);
        PascalRenderedTemplate renderedTemplate = renderObservedTemplate(pascalTemplateObserver, template);

        // Assert
        assertThat(renderedTemplate.sourceNodes()).singleElement().isSameAs(sourceNode);
    }

    @Test
    @DisplayName("Keeps equal source nodes when they are different objects")
    void retainsDistinctNodesWithEqualValues() {
        // Arrange
        PascalTemplateObserver pascalTemplateObserver = new PascalTemplateObserver();
        ParseTree firstNode = new EqualParseTree();
        ParseTree secondNode = new EqualParseTree();
        ST template = new ST("output");

        // Act
        pascalTemplateObserver.templateAssociated(firstNode, template);
        pascalTemplateObserver.templateAssociated(secondNode, template);
        PascalRenderedTemplate renderedTemplate = renderObservedTemplate(pascalTemplateObserver, template);

        // Assert
        assertThat(firstNode).isEqualTo(secondNode).isNotSameAs(secondNode);
        assertThat(renderedTemplate.sourceNodes())
                .hasSize(2)
                .anySatisfy(node -> assertThat(node).isSameAs(firstNode))
                .anySatisfy(node -> assertThat(node).isSameAs(secondNode));
    }

    @Test
    @DisplayName("A rendered template keeps its source nodes when the observer receives more associations")
    void isolatesSourceNodesFromLaterObservations() {
        // Arrange
        PascalTemplateObserver pascalTemplateObserver = new PascalTemplateObserver();
        ParseTree firstNode = new ParserRuleContext();
        ST template = new ST("output");
        pascalTemplateObserver.templateAssociated(firstNode, template);
        PascalRenderedTemplate renderedTemplate = renderObservedTemplate(pascalTemplateObserver, template);

        // Act
        pascalTemplateObserver.templateAssociated(new ParserRuleContext(), template);

        // Assert
        assertThat(renderedTemplate.sourceNodes()).singleElement().isSameAs(firstNode);
    }

    @Test
    @DisplayName("Rendered template source nodes cannot be modified by callers")
    void exposesReadOnlySourceNodes() {
        // Arrange
        PascalTemplateObserver pascalTemplateObserver = new PascalTemplateObserver();
        ST template = new ST("output");
        pascalTemplateObserver.templateAssociated(new ParserRuleContext(), template);

        // Act
        PascalRenderedTemplate renderedTemplate = renderObservedTemplate(pascalTemplateObserver, template);

        // Assert
        assertThatThrownBy(() -> renderedTemplate.sourceNodes().clear())
                .isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Each rendering of the same template keeps its own output span")
    void retainsSeparateRenderOccurrences() {
        // Arrange
        PascalTemplateObserver pascalTemplateObserver = new PascalTemplateObserver();
        ParseTree sourceNode = new ParserRuleContext();
        ST template = new ST("output");
        pascalTemplateObserver.templateAssociated(sourceNode, template);
        EvalTemplateEvent firstRender = new EvalTemplateEvent(new InstanceScope(null, template), 0, 5);
        EvalTemplateEvent secondRender = new EvalTemplateEvent(new InstanceScope(null, template), 7, 12);

        // Act
        List<PascalRenderedTemplate> renderedTemplates =
                pascalTemplateObserver.renderedTemplates(List.of(firstRender, secondRender));

        // Assert
        assertThat(renderedTemplates)
                .extracting(PascalRenderedTemplate::span)
                .containsExactly(new SourceSpan(0, 5), new SourceSpan(7, 12));
        assertThat(renderedTemplates)
                .allSatisfy(renderedTemplate -> assertThat(renderedTemplate.sourceNodes())
                        .singleElement()
                        .isSameAs(sourceNode));
    }

    /** Supplies one rendered occurrence for the observed template. */
    private PascalRenderedTemplate renderObservedTemplate(PascalTemplateObserver pascalTemplateObserver, ST template) {
        EvalTemplateEvent event = new EvalTemplateEvent(new InstanceScope(null, template), 0, 5);
        return pascalTemplateObserver.renderedTemplates(List.of(event)).getFirst();
    }

    /** Gives separate tree nodes equal values to check identity-based storage. */
    private static final class EqualParseTree extends ParserRuleContext {
        @Override
        public boolean equals(Object other) {
            return other instanceof EqualParseTree;
        }

        @Override
        public int hashCode() {
            return 1;
        }
    }
}
