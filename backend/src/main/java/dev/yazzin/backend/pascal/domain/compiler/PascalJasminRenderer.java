package dev.yazzin.backend.pascal.domain.compiler;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.model.PascalRenderedFragment;
import dev.yazzin.backend.pascal.domain.observation.compiler.PascalCompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.io.StringWriter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.OptionalInt;
import java.util.Set;
import org.antlr.v4.runtime.tree.ParseTree;
import org.antlr.v4.runtime.tree.TerminalNode;
import org.stringtemplate.v4.AutoIndentWriter;
import org.stringtemplate.v4.InstanceScope;
import org.stringtemplate.v4.Interpreter;
import org.stringtemplate.v4.ST;
import org.stringtemplate.v4.debug.EvalExprEvent;
import org.stringtemplate.v4.debug.EvalTemplateEvent;
import org.stringtemplate.v4.debug.InterpEvent;

/** Renders one Jasmin program and reports its template and instruction ranges for the compilation trace. */
final class PascalJasminRenderer {
    private final Map<ST, Set<ParseTree>> sourceNodesByTemplate = new IdentityHashMap<>();

    /** Retains every source occurrence when different nodes share one template. */
    void associateTemplate(ParseTree sourceNode, ST template) {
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

    /** Renders the program and reports the source associations from the same output. */
    String render(ST programTemplate, PascalCompilationObserver compilationObserver) {
        StringWriter jasminOutput = new StringWriter();
        Interpreter interpreter =
                new Interpreter(programTemplate.groupThatCreatedThisInstance, Locale.getDefault(), true);
        interpreter.exec(new AutoIndentWriter(jasminOutput), new InstanceScope(null, programTemplate));
        String jasmin = jasminOutput.toString();
        List<PascalRenderedFragment> renderedFragments = renderedFragments(interpreter.getEvents(), jasmin);
        compilationObserver.jasminRendered(jasmin, renderedFragments);
        return jasmin;
    }

    /** Resolves rendered blocks and instruction ranges from the Jasmin output. */
    List<PascalRenderedFragment> renderedFragments(List<InterpEvent> events, String jasmin) {
        // Template events establish the parent and source of each output block.
        List<EvalTemplateEvent> templateEvents = renderedTemplateEvents(events);
        Map<InstanceScope, Integer> templateIndices = indexTemplateScopes(templateEvents);
        List<PascalRenderedFragment> fragments = createTemplateFragments(templateEvents, templateIndices);

        // Attribute events identify smaller ranges inside the rendered blocks.
        collectOperatorInstructions(events, templateIndices, fragments, jasmin); // Link operators to instructions,
                                                                               // for example + to iadd.
        collectParameterDescriptors(events, templateIndices, fragments); // Link parameters to signature types,
                                                                         // for example integer to I.
        removeSpecificSourceBlockMappings(fragments); // Highlight iadd instead of the whole expression for +.
        return List.copyOf(fragments);
    }

    /** Keeps template events that produced text in the Jasmin output. */
    private List<EvalTemplateEvent> renderedTemplateEvents(List<InterpEvent> events) {
        return events.stream()
                .filter(EvalTemplateEvent.class::isInstance)
                .map(EvalTemplateEvent.class::cast)
                .filter(event -> event.outputStopChar >= event.outputStartChar)
                .toList();
    }

    /** Indexes all template scopes before resolving their parent scopes. */
    private Map<InstanceScope, Integer> indexTemplateScopes(List<EvalTemplateEvent> templateEvents) {
        Map<InstanceScope, Integer> templateIndices = new IdentityHashMap<>();
        for (int index = 0; index < templateEvents.size(); index++) {
            templateIndices.put(templateEvents.get(index).scope, index);
        }
        return templateIndices;
    }

    /** Builds a fragment for each rendered template and its source nodes. */
    private List<PascalRenderedFragment> createTemplateFragments(
            List<EvalTemplateEvent> templateEvents, Map<InstanceScope, Integer> templateIndices) {
        List<PascalRenderedFragment> fragments = new ArrayList<>();
        for (int index = 0; index < templateEvents.size(); index++) {
            EvalTemplateEvent event = templateEvents.get(index);
            OptionalInt parentIndex = findRenderedParentIndex(event.scope.parent, templateIndices);
            Set<ParseTree> sourceNodes = sourceNodesByTemplate.getOrDefault(event.scope.st, Set.of());
            SourceSpan outputSpan = new SourceSpan(event.outputStartChar, event.outputStopChar);
            String templateName = event.scope.st.getName();
            PascalRenderedFragment templateFragment =
                    new PascalRenderedFragment(index, templateName, parentIndex, sourceNodes, outputSpan);
            fragments.add(templateFragment);
        }
        return fragments;
    }

    /** Adds the exact Jasmin instruction ranges associated with Pascal operators. */
    private void collectOperatorInstructions(
            List<InterpEvent> events,
            Map<InstanceScope, Integer> templateIndices,
            List<PascalRenderedFragment> fragments,
            String jasmin) {
        for (InterpEvent event : events) {
            // Only rendered operator expressions can provide an instruction range.
            if (!(event instanceof EvalExprEvent expressionEvent) || !isRenderedOperatorInstruction(expressionEvent)) {
                continue;
            }
            addOperatorInstruction(expressionEvent, events, templateIndices, fragments, jasmin);
        }
    }

    /** Adds an operator instruction when its template and source operator are known. */
    private void addOperatorInstruction(
            EvalExprEvent instructionEvent,
            List<InterpEvent> events,
            Map<InstanceScope, Integer> templateIndices,
            List<PascalRenderedFragment> fragments,
            String jasmin) {
        Integer parentIndex = templateIndices.get(instructionEvent.scope);
        Set<ParseTree> operators = operatorNodes(instructionEvent.scope.st);
        // An instruction needs a rendered parent and at least one source operator.
        if (parentIndex == null || operators.isEmpty()) {
            return;
        }

        // StringTemplate can include indentation in an attribute's output range.
        int instructionStart = instructionEvent.outputStartChar;
        while (instructionStart <= instructionEvent.outputStopChar
                && Character.isWhitespace(jasmin.charAt(instructionStart))) {
            instructionStart++;
        }
        // The output must contain an instruction after indentation is removed.
        if (instructionStart > instructionEvent.outputStopChar) {
            return;
        }
        int instructionEnd = instructionEnd(instructionEvent, events, jasmin);
        SourceSpan instructionSpan = new SourceSpan(instructionStart, instructionEnd);
        PascalRenderedFragment instructionFragment = new PascalRenderedFragment(
                fragments.size(), "/instruction", OptionalInt.of(parentIndex), operators, instructionSpan);
        fragments.add(instructionFragment);
    }

    /** Recognizes operator attributes that produced Jasmin text. */
    private boolean isRenderedOperatorInstruction(EvalExprEvent event) {
        return event.outputStopChar >= event.outputStartChar && isOperatorInstruction(event);
    }

    /** Links each declared parameter to its type descriptor in the rendered method signature. */
    private void collectParameterDescriptors(
            List<InterpEvent> events,
            Map<InstanceScope, Integer> indicesByRenderedScope,
            List<PascalRenderedFragment> renderedFragments) {
        for (InterpEvent event : events) {
            // Only rendered parameter descriptor lists can identify parameter ranges.
            if (!(event instanceof EvalExprEvent expressionEvent)
                    || !isRenderedParameterDescriptorList(expressionEvent)) {
                continue;
            }
            Integer parentIndex = indicesByRenderedScope.get(expressionEvent.scope);
            // Parameter fragments need a rendered method template as their parent.
            if (parentIndex == null) {
                continue;
            }
            addParameterDescriptors(expressionEvent, parentIndex, renderedFragments);
        }
    }

    /** Finds the rendered parameter descriptor list in a method template. */
    private boolean isRenderedParameterDescriptorList(EvalExprEvent event) {
        return event.scope.st.getName().equals("/functionDecl")
                && event.expr.equals("<paramDescriptors; separator=\"\">")
                && event.outputStopChar >= event.outputStartChar;
    }

    /** Preserves declaration order when equal parameter descriptors occur in one signature. */
    private void addParameterDescriptors(
            EvalExprEvent expressionEvent, int parentIndex, List<PascalRenderedFragment> renderedFragments) {
        ST methodTemplate = expressionEvent.scope.st;
        List<TerminalNode> parameterNodes = sourceNodesByTemplate.getOrDefault(methodTemplate, Set.of()).stream()
                .filter(TerminalNode.class::isInstance)
                .map(TerminalNode.class::cast)
                .filter(node -> node.getParent() instanceof PascalParser.ParamContext)
                .sorted(Comparator.comparingInt(node -> node.getSymbol().getStartIndex()))
                .toList();
        List<?> descriptors = (List<?>) methodTemplate.getAttribute("paramDescriptors");
        int descriptorStart = expressionEvent.outputStartChar;
        for (int parameterIndex = 0; parameterIndex < parameterNodes.size(); parameterIndex++) {
            String descriptor = (String) descriptors.get(parameterIndex);
            SourceSpan descriptorSpan = new SourceSpan(descriptorStart, descriptorStart + descriptor.length() - 1);
            renderedFragments.add(new PascalRenderedFragment(
                    renderedFragments.size(),
                    "/parameterDescriptor",
                    OptionalInt.of(parentIndex),
                    Set.of(parameterNodes.get(parameterIndex)),
                    descriptorSpan));
            descriptorStart += descriptor.length();
        }
    }

    /** Keeps source nodes linked to their specific output instead of their containing block. */
    private void removeSpecificSourceBlockMappings(List<PascalRenderedFragment> renderedFragments) {
        // Gather nodes that already map to an instruction or parameter descriptor.
        Map<Integer, Set<ParseTree>> specificSourceNodesByParent = new HashMap<>();
        for (PascalRenderedFragment renderedFragment : renderedFragments) {
            // Only instruction and parameter descriptor fragments have more specific source mappings.
            if (!renderedFragment.renderedKind().equals("/instruction")
                    && !renderedFragment.renderedKind().equals("/parameterDescriptor")) {
                continue;
            }
            int parentIndex = renderedFragment.parentIndex().orElseThrow();
            specificSourceNodesByParent
                    .computeIfAbsent(parentIndex, ignored -> Collections.newSetFromMap(new IdentityHashMap<>()))
                    .addAll(renderedFragment.sourceNodes());
        }

        // Remove those nodes from the containing block to keep their mapping precise.
        for (Map.Entry<Integer, Set<ParseTree>> parentSourceNodesToRemove : specificSourceNodesByParent.entrySet()) {
            int parentIndex = parentSourceNodesToRemove.getKey();
            PascalRenderedFragment parentFragment = renderedFragments.get(parentIndex);
            Set<ParseTree> parentSourceNodes = Collections.newSetFromMap(new IdentityHashMap<>());
            parentSourceNodes.addAll(parentFragment.sourceNodes());
            parentSourceNodes.removeAll(parentSourceNodesToRemove.getValue());
            PascalRenderedFragment updatedParentFragment = new PascalRenderedFragment(
                    parentFragment.index(),
                    parentFragment.renderedKind(),
                    parentFragment.parentIndex(),
                    parentSourceNodes,
                    parentFragment.span());
            renderedFragments.set(parentIndex, updatedParentFragment);
        }
    }

    /** Includes the target label in a comparison branch instruction's range. */
    private int instructionEnd(EvalExprEvent instructionEvent, List<InterpEvent> events, String jasmin) {
        // Only branch instructions need their target label included.
        if (!instructionEvent.expr.equals("<branchOpcode>")) {
            return instructionEvent.outputStopChar;
        }
        for (InterpEvent event : events) {
            // Only a matching label event can provide the branch target.
            if (!(event instanceof EvalExprEvent labelEvent) || !isBranchTarget(instructionEvent, labelEvent)) {
                continue;
            }
            String textBetween = jasmin.substring(instructionEvent.outputStopChar + 1, labelEvent.outputStartChar);
            // The label belongs to this instruction when only whitespace separates them.
            if (textBetween.isBlank()) {
                return labelEvent.outputStopChar;
            }
        }
        return instructionEvent.outputStopChar;
    }

    /** Matches a branch instruction to the following label in the same template. */
    private boolean isBranchTarget(EvalExprEvent instructionEvent, EvalExprEvent labelEvent) {
        return labelEvent.scope == instructionEvent.scope
                && labelEvent.expr.equals("<labelTrue>")
                && labelEvent.outputStartChar > instructionEvent.outputStopChar;
    }

    /** Identifies the template attributes that emit instructions for Pascal operators. */
    private boolean isOperatorInstruction(EvalExprEvent event) {
        String templateName = event.scope.st.getName();
        String expression = event.expr;
        return switch (templateName) {
            case "/binaryExpression", "/unaryExpression" -> expression.equals("<opcode>");
            case "/booleanNot" -> expression.equals("iconst_1") || expression.equals("ixor");
            case "/comparison" -> expression.equals("<prepareOpcode>") || expression.equals("<branchOpcode>");
            default -> false;
        };
    }

    /** Finds the operator nodes associated with a rendered expression template. */
    private Set<ParseTree> operatorNodes(ST template) {
        Set<ParseTree> operators = Collections.newSetFromMap(new IdentityHashMap<>());
        for (ParseTree sourceNode : sourceNodesByTemplate.getOrDefault(template, Set.of())) {
            if (isOperatorNode(sourceNode)) {
                operators.add(sourceNode);
            }
        }
        return operators;
    }

    /** Distinguishes operator nodes from expressions that share the same template. */
    private boolean isOperatorNode(ParseTree sourceNode) {
        // A relational operator has its own parser rule.
        if (sourceNode instanceof PascalParser.RelOpContext) {
            return true;
        }
        // Other operators must be terminal nodes inside an operator expression.
        if (!(sourceNode instanceof TerminalNode terminal)) {
            return false;
        }
        ParseTree parent = terminal.getParent();
        return parent instanceof PascalParser.AdditiveExprContext
                || parent instanceof PascalParser.MultiplicativeExprContext
                || parent instanceof PascalParser.UnaryExprContext;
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
