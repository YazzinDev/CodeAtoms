package dev.yazzin.backend.pascal.domain.compiler;

import dev.yazzin.backend.pascal.domain.model.PascalRenderedTemplate;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.OptionalInt;
import java.util.Set;
import org.antlr.v4.runtime.tree.ParseTree;
import org.stringtemplate.v4.InstanceScope;
import org.stringtemplate.v4.ST;
import org.stringtemplate.v4.debug.EvalTemplateEvent;
import org.stringtemplate.v4.debug.InterpEvent;

/** Collects source nodes and rendered Jasmin template ranges for trace assembly. */
final class PascalTemplateObserver {
    private final Map<ST, Set<ParseTree>> sourceNodesByTemplate = new IdentityHashMap<>();

    /** Retains every source occurrence when different nodes share one template. */
    void templateAssociated(ParseTree sourceNode, ST template) {
        // Visitor results without a template have no Jasmin output to associate.
        if (template == null) {
            return;
        }

        // Use node identity to keep distinct occurrences even when their values are equal.
        Set<ParseTree> sourceNodes = sourceNodesByTemplate.get(template);
        if (sourceNodes == null) {
            sourceNodes = Collections.newSetFromMap(new IdentityHashMap<>());
            sourceNodesByTemplate.put(template, sourceNodes);
        }
        sourceNodes.add(sourceNode);
    }

    /** Resolves template occurrences and their parents from the render that produced the Jasmin text. */
    List<PascalRenderedTemplate> renderedTemplates(List<InterpEvent> events) {
        // Only template events with output provide selectable Jasmin ranges.
        List<EvalTemplateEvent> renderedTemplateEvents = events.stream()
                .filter(EvalTemplateEvent.class::isInstance)
                .map(EvalTemplateEvent.class::cast)
                .filter(event -> event.outputStopChar >= event.outputStartChar)
                .toList();

        // Index every scope before resolving parents because children are reported first.
        Map<InstanceScope, Integer> indicesByRenderedScope = new IdentityHashMap<>();
        for (int templateIndex = 0; templateIndex < renderedTemplateEvents.size(); templateIndex++) {
            indicesByRenderedScope.put(renderedTemplateEvents.get(templateIndex).scope, templateIndex);
        }

        // Connect each rendered occurrence to its source nodes and nearest rendered parent.
        List<PascalRenderedTemplate> renderedTemplates = new ArrayList<>();
        for (int templateIndex = 0; templateIndex < renderedTemplateEvents.size(); templateIndex++) {
            EvalTemplateEvent templateEvent = renderedTemplateEvents.get(templateIndex);
            OptionalInt parentIndex = findRenderedParentIndex(templateEvent.scope.parent, indicesByRenderedScope);
            Set<ParseTree> sourceNodes = sourceNodesByTemplate.getOrDefault(templateEvent.scope.st, Set.of());
            SourceSpan outputSpan = new SourceSpan(templateEvent.outputStartChar, templateEvent.outputStopChar);
            String templateName = templateEvent.scope.st.getName();
            PascalRenderedTemplate renderedTemplate =
                    new PascalRenderedTemplate(templateIndex, templateName, parentIndex, sourceNodes, outputSpan);
            renderedTemplates.add(renderedTemplate);
        }
        return List.copyOf(renderedTemplates);
    }

    /** Finds the nearest enclosing template with a selectable output range, if one exists. */
    private OptionalInt findRenderedParentIndex(InstanceScope parentScope, Map<InstanceScope, Integer> indicesByScope) {
        while (parentScope != null) {
            Integer parentIndex = indicesByScope.get(parentScope);
            if (parentIndex != null) {
                return OptionalInt.of(parentIndex);
            }
            parentScope = parentScope.parent;
        }
        return OptionalInt.empty();
    }
}
