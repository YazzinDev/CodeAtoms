package dev.yazzin.backend.pascal.domain.compiler;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.yazzin.backend.pascal.domain.model.PascalRenderedFragment;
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

@DisplayName("Pascal Jasmin template source occurrences")
class PascalJasminRendererTest {
    @Test
    @DisplayName("Rendered templates retain their definition name for fragment classification")
    void retainsTemplateDefinitionName() {
        // Arrange
        PascalJasminRenderer pascalJasminRenderer = new PascalJasminRenderer();
        STGroupFile templates = new STGroupFile("templates/pascal/pascal_codegen.stg");
        ST template = templates.getInstanceOf("constant");

        // Act
        PascalRenderedFragment renderedFragment = renderObservedTemplate(pascalJasminRenderer, template);

        // Assert
        assertThat(renderedFragment.renderedKind()).isEqualTo("/constant");
    }

    @Test
    @DisplayName("Keeps a repeatedly reported source node only once")
    void retainsRepeatedNodeOnce() {
        // Arrange
        PascalJasminRenderer pascalJasminRenderer = new PascalJasminRenderer();
        ParseTree sourceNode = new ParserRuleContext();
        ST template = new ST("output");

        // Act
        pascalJasminRenderer.associateTemplate(sourceNode, template);
        pascalJasminRenderer.associateTemplate(sourceNode, template);
        PascalRenderedFragment renderedFragment = renderObservedTemplate(pascalJasminRenderer, template);

        // Assert
        assertThat(renderedFragment.sourceNodes()).singleElement().isSameAs(sourceNode);
    }

    @Test
    @DisplayName("Keeps equal source nodes when they are different objects")
    void retainsDistinctNodesWithEqualValues() {
        // Arrange
        PascalJasminRenderer pascalJasminRenderer = new PascalJasminRenderer();
        ParseTree firstNode = new EqualParseTree();
        ParseTree secondNode = new EqualParseTree();
        ST template = new ST("output");

        // Act
        pascalJasminRenderer.associateTemplate(firstNode, template);
        pascalJasminRenderer.associateTemplate(secondNode, template);
        PascalRenderedFragment renderedFragment = renderObservedTemplate(pascalJasminRenderer, template);

        // Assert
        assertThat(firstNode).isEqualTo(secondNode).isNotSameAs(secondNode);
        assertThat(renderedFragment.sourceNodes())
                .hasSize(2)
                .anySatisfy(node -> assertThat(node).isSameAs(firstNode))
                .anySatisfy(node -> assertThat(node).isSameAs(secondNode));
    }

    @Test
    @DisplayName("A rendered template keeps its source nodes when the renderer receives more associations")
    void isolatesSourceNodesFromLaterObservations() {
        // Arrange
        PascalJasminRenderer pascalJasminRenderer = new PascalJasminRenderer();
        ParseTree firstNode = new ParserRuleContext();
        ST template = new ST("output");
        pascalJasminRenderer.associateTemplate(firstNode, template);
        PascalRenderedFragment renderedFragment = renderObservedTemplate(pascalJasminRenderer, template);

        // Act
        pascalJasminRenderer.associateTemplate(new ParserRuleContext(), template);

        // Assert
        assertThat(renderedFragment.sourceNodes()).singleElement().isSameAs(firstNode);
    }

    @Test
    @DisplayName("Rendered template source nodes cannot be modified by callers")
    void exposesReadOnlySourceNodes() {
        // Arrange
        PascalJasminRenderer pascalJasminRenderer = new PascalJasminRenderer();
        ST template = new ST("output");
        pascalJasminRenderer.associateTemplate(new ParserRuleContext(), template);

        // Act
        PascalRenderedFragment renderedFragment = renderObservedTemplate(pascalJasminRenderer, template);

        // Assert
        assertThatThrownBy(() -> renderedFragment.sourceNodes().clear())
                .isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Each rendering of the same template keeps its own output span")
    void retainsSeparateRenderOccurrences() {
        // Arrange
        PascalJasminRenderer pascalJasminRenderer = new PascalJasminRenderer();
        ParseTree sourceNode = new ParserRuleContext();
        ST template = new ST("output");
        pascalJasminRenderer.associateTemplate(sourceNode, template);
        EvalTemplateEvent firstRender = new EvalTemplateEvent(new InstanceScope(null, template), 0, 5);
        EvalTemplateEvent secondRender = new EvalTemplateEvent(new InstanceScope(null, template), 7, 12);

        // Act
        List<PascalRenderedFragment> renderedFragments =
                pascalJasminRenderer.renderedFragments(List.of(firstRender, secondRender), "output output");

        // Assert
        assertThat(renderedFragments)
                .extracting(PascalRenderedFragment::span)
                .containsExactly(new SourceSpan(0, 5), new SourceSpan(7, 12));
        assertThat(renderedFragments)
                .allSatisfy(renderedFragment -> assertThat(renderedFragment.sourceNodes())
                        .singleElement()
                        .isSameAs(sourceNode));
    }

    /** Supplies one rendered occurrence for the observed template. */
    private PascalRenderedFragment renderObservedTemplate(PascalJasminRenderer pascalJasminRenderer, ST template) {
        EvalTemplateEvent event = new EvalTemplateEvent(new InstanceScope(null, template), 0, 5);
        return pascalJasminRenderer.renderedFragments(List.of(event), "output").getFirst();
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
