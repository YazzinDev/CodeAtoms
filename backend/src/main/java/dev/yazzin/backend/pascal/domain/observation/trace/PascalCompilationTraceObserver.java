package dev.yazzin.backend.pascal.domain.observation.trace;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.model.PascalRenderedFragment;
import dev.yazzin.backend.pascal.domain.model.fragment.JasminFragmentType;
import dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType;
import dev.yazzin.backend.pascal.domain.observation.compiler.PascalCompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceOffsetIndex;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
import dev.yazzin.backend.shared.domain.model.trace.relation.Relation;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.antlr.v4.runtime.ParserRuleContext;
import org.antlr.v4.runtime.Token;
import org.antlr.v4.runtime.tree.ParseTree;
import org.antlr.v4.runtime.tree.TerminalNode;

/** Collects source, parse-tree and Jasmin fragments and their relations for one Pascal compiler run. */
public final class PascalCompilationTraceObserver implements PascalCompilationObserver {
    private final List<PascalTextFragment> sourceFragments = new ArrayList<>();
    private final List<PascalTreeFragment> treeFragments = new ArrayList<>();
    private final List<PascalTextFragment> jasminFragments = new ArrayList<>();
    private final List<Relation> collectedRelations = new ArrayList<>();
    private final Map<ParseTree, FragmentId> treeFragmentIdsByNode = new IdentityHashMap<>();

    /** Collects source and parse-tree fragments from the checked tree of one submitted document. */
    @Override
    public void pascalParseTreeObserved(SourceDocument sourceDocument, ParseTree parseTree) {
        SourceOffsetIndex sourceOffsets = new SourceOffsetIndex(sourceDocument.sourceCode());
        collectParseTree(parseTree, null, null, sourceOffsets, null);
    }

    /** Collects the complete Jasmin document and its rendered block and instruction ranges. */
    @Override
    public void jasminRendered(String jasmin, List<PascalRenderedFragment> renderedFragments) {
        Fragment documentFragment =
                new Fragment(new FragmentId("PASCAL_JASMIN_FRAGMENT"), JasminFragmentType.JASMIN_DOCUMENT);
        SourceSpan documentSpan = new SourceSpan(0, jasmin.length() - 1);
        PascalTextFragment observedDocument = new PascalTextFragment(documentFragment, documentSpan);
        jasminFragments.add(observedDocument);
        collectJasminFragments(renderedFragments, documentFragment.id());
    }

    /** Returns an immutable snapshot of the fragments and relations collected during this run. */
    public PascalCompilationObservations assembleCompilationObservations() {
        return new PascalCompilationObservations(sourceFragments, treeFragments, jasminFragments, collectedRelations);
    }

    /** Collects every parser node and links its source range when one is selectable. */
    private void collectParseTree(
            ParseTree syntaxNode,
            FragmentId treeParentId,
            FragmentId sourceParentId,
            SourceOffsetIndex sourceOffsets,
            Token statementSeparator) {
        // Collect the source fragment and its containment relation.
        Optional<SourceSpan> nodeSourceSpan = sourceSpan(syntaxNode, sourceOffsets, statementSeparator);
        PascalFragmentType fragmentType = sourceFragmentTypeFor(syntaxNode);
        FragmentId sourceFragmentId = addSourceFragment(fragmentType, nodeSourceSpan, sourceParentId);

        // Collect the parse-tree fragment and its containment relation.
        FragmentId treeFragmentId = addTreeFragment(syntaxNode, fragmentType, treeParentId);
        treeFragmentIdsByNode.put(syntaxNode, treeFragmentId);

        // Connect the fragments when the node covers source text.
        if (sourceFragmentId != null) {
            relate(RelationType.MAPS_TO, sourceFragmentId, treeFragmentId);
        }

        // Collect child nodes under their nearest source and tree parents.
        FragmentId nextSourceParentId = sourceFragmentId == null ? sourceParentId : sourceFragmentId;
        for (int childIndex = 0; childIndex < syntaxNode.getChildCount(); childIndex++) {
            ParseTree childSyntaxNode = syntaxNode.getChild(childIndex);
            Token childStatementSeparator = statementSeparatorForChild(syntaxNode, childIndex, statementSeparator);
            collectParseTree(
                    childSyntaxNode, treeFragmentId, nextSourceParentId, sourceOffsets, childStatementSeparator);
        }
    }

    /** Assigns list separators to their preceding statement without searching the whole statement list. */
    private Token statementSeparatorForChild(ParseTree parentNode, int childIndex, Token statementSeparator) {
        // The statement wrapper passes the separator to its single construct.
        if (parentNode instanceof PascalParser.StatementContext) {
            return statementSeparator;
        }
        if (!(parentNode instanceof PascalParser.StatementListContext)
                || !(parentNode.getChild(childIndex) instanceof PascalParser.StatementContext statement)
                || statement.getChildCount() == 0
                || childIndex + 1 >= parentNode.getChildCount()) {
            return null;
        }
        ParseTree nextChild = parentNode.getChild(childIndex + 1);
        if (nextChild instanceof TerminalNode terminal && terminal.getSymbol().getType() == PascalLexer.SEMICOLON) {
            return terminal.getSymbol();
        }
        return null;
    }

    /** Adds a tree fragment and records its parent when one exists. */
    private FragmentId addTreeFragment(
            ParseTree syntaxNode, PascalFragmentType fragmentType, FragmentId parentFragmentId) {
        FragmentId fragmentId = new FragmentId("PASCAL_TREE_FRAGMENT_" + treeFragments.size());
        Fragment treeFragment = new Fragment(fragmentId, fragmentType);
        PascalTreeFragment observedNode = new PascalTreeFragment(syntaxNode, treeFragment);
        treeFragments.add(observedNode);
        if (parentFragmentId != null) {
            relate(RelationType.CONTAINS, parentFragmentId, fragmentId);
        }
        return fragmentId;
    }

    /** Connects rendered Jasmin fragments to their parents and source nodes. */
    private void collectJasminFragments(List<PascalRenderedFragment> renderedFragments, FragmentId documentFragmentId) {
        for (PascalRenderedFragment renderedFragment : renderedFragments) {
            JasminFragmentType fragmentType = jasminFragmentType(renderedFragment.renderedKind());
            Fragment templateFragment = new Fragment(jasminTemplateFragmentId(renderedFragment.index()), fragmentType);
            PascalTextFragment observedTemplate = new PascalTextFragment(templateFragment, renderedFragment.span());
            jasminFragments.add(observedTemplate);

            // Templates without a rendered parent belong directly to the Jasmin document.
            FragmentId parentFragmentId = renderedFragment.parentIndex().isPresent()
                    ? jasminTemplateFragmentId(renderedFragment.parentIndex().getAsInt())
                    : documentFragmentId;
            relate(RelationType.CONTAINS, parentFragmentId, templateFragment.id());
            relateTemplateSourceNodes(renderedFragment, templateFragment.id());
        }
    }

    /** Derives IDs from render indices so parents can be referenced before their fragments are collected. */
    private FragmentId jasminTemplateFragmentId(int templateIndex) {
        return new FragmentId("PASCAL_JASMIN_TEMPLATE_" + templateIndex);
    }

    /** Connects source nodes and their equivalent syntax nodes to the rendered fragment. */
    private void relateTemplateSourceNodes(PascalRenderedFragment renderedFragment, FragmentId jasminFragmentId) {
        Set<FragmentId> treeFragmentIds = new HashSet<>();
        for (ParseTree sourceNode : renderedFragment.sourceNodes()) {
            addTreeFragmentId(sourceNode, treeFragmentIds);
            addEquivalentSyntaxNodes(sourceNode, renderedFragment.renderedKind(), treeFragmentIds);
        }
        List<FragmentId> sortedTreeFragmentIds = new ArrayList<>(treeFragmentIds);
        sortedTreeFragmentIds.sort(Comparator.comparing(FragmentId::value));
        for (FragmentId treeFragmentId : sortedTreeFragmentIds) {
            relate(RelationType.MAPS_TO, treeFragmentId, jasminFragmentId);
        }
    }

    /** Gives syntax nodes the same output when they spell the same source construct. */
    private void addEquivalentSyntaxNodes(ParseTree sourceNode, String renderedKind, Set<FragmentId> treeFragmentIds) {
        if (sourceNode instanceof PascalParser.RelOpContext operator && renderedKind.equals("/instruction")) {
            addTreeFragmentId(operator.getChild(0), treeFragmentIds);
        } else if (sourceNode instanceof PascalParser.LiteralExprContext expression
                && renderedKind.equals("/constant")) {
            addTreeFragmentId(expression.literal(), treeFragmentIds);
            addTreeFragmentId(expression.literal().getChild(0), treeFragmentIds);
        } else if (sourceNode instanceof PascalParser.IdentifierExprContext expression
                && (renderedKind.equals("/loadLocal") || renderedKind.equals("/loadGlobal"))) {
            addTreeFragmentId(expression.ID(), treeFragmentIds);
        } else if (sourceNode instanceof PascalParser.FunctionDeclContext function) {
            addTreeFragmentId(function.ID(), treeFragmentIds);
        } else if (sourceNode instanceof PascalParser.ProcedureDeclContext procedure) {
            addTreeFragmentId(procedure.ID(), treeFragmentIds);
        } else if (sourceNode instanceof PascalParser.FunctionCallExprContext call) {
            addTreeFragmentId(call.ID(), treeFragmentIds);
        } else if (sourceNode instanceof PascalParser.FunctionCallContext call) {
            addTreeFragmentId(call.ID(), treeFragmentIds);
        } else if (sourceNode instanceof PascalParser.ProgramFileContext program) {
            addTreeFragmentId(program.ID(), treeFragmentIds);
        }
    }

    /** Finds the fragment belonging to the original parser node. */
    private void addTreeFragmentId(ParseTree syntaxNode, Set<FragmentId> treeFragmentIds) {
        FragmentId treeFragmentId = treeFragmentIdsByNode.get(syntaxNode);
        if (treeFragmentId != null) {
            treeFragmentIds.add(treeFragmentId);
        }
    }

    /** Records a selectable source range and its enclosing source fragment. */
    private FragmentId addSourceFragment(
            PascalFragmentType sourceFragmentType, Optional<SourceSpan> sourceSpan, FragmentId parentFragmentId) {
        if (sourceSpan.isEmpty()) {
            return null;
        }

        FragmentId fragmentId = new FragmentId("PASCAL_SOURCE_FRAGMENT_" + sourceFragments.size());
        Fragment sourceFragment = new Fragment(fragmentId, sourceFragmentType);
        PascalTextFragment observedSource = new PascalTextFragment(sourceFragment, sourceSpan.orElseThrow());
        sourceFragments.add(observedSource);

        // Only non-root source fragments have a containing source fragment.
        if (parentFragmentId != null) {
            relate(RelationType.CONTAINS, parentFragmentId, fragmentId);
        }
        return fragmentId;
    }

    /** Classifies source constructs and retains ranges for structural Pascal nodes. */
    private PascalFragmentType sourceFragmentTypeFor(ParseTree syntaxNode) {
        PascalFragmentType sourceFragmentType = switch (syntaxNode) {
            case PascalParser.ProgramFileContext program -> PascalFragmentType.PASCAL_PROGRAM;
            case PascalParser.VarDeclarationContext declaration -> PascalFragmentType.PASCAL_VARIABLE_DECLARATION;
            case PascalParser.FunctionDeclContext function -> PascalFragmentType.PASCAL_FUNCTION;
            case PascalParser.ProcedureDeclContext procedure -> PascalFragmentType.PASCAL_PROCEDURE;
            case PascalParser.TypeDeclContext typeDeclaration -> PascalFragmentType.PASCAL_TYPE;
            case PascalParser.StatementListContext statements -> PascalFragmentType.PASCAL_STATEMENT_BLOCK;
            case PascalParser.CompoundStatementContext compoundStatement -> PascalFragmentType.PASCAL_STATEMENT_BLOCK;
            case PascalParser.AssignmentContext assignment -> PascalFragmentType.PASCAL_ASSIGNMENT;
            case PascalParser.IfStatementContext ifStatement -> PascalFragmentType.PASCAL_IF_STATEMENT;
            case PascalParser.WhileStatementContext whileStatement -> PascalFragmentType.PASCAL_WHILE_STATEMENT;
            case PascalParser.WritelnStatementContext writelnStatement -> PascalFragmentType.PASCAL_WRITELN_STATEMENT;
            case PascalParser.UnaryExprContext unaryExpression -> PascalFragmentType.PASCAL_UNARY_EXPRESSION;
            case PascalParser.MultiplicativeExprContext multiplicativeExpression ->
                PascalFragmentType.PASCAL_BINARY_EXPRESSION;
            case PascalParser.AdditiveExprContext additiveExpression -> PascalFragmentType.PASCAL_BINARY_EXPRESSION;
            case PascalParser.RelationalExprContext relationalExpression -> PascalFragmentType.PASCAL_BINARY_EXPRESSION;
            case PascalParser.FunctionCallExprContext functionCallExpression ->
                PascalFragmentType.PASCAL_SUBROUTINE_CALL;
            case PascalParser.FunctionCallContext functionCall -> PascalFragmentType.PASCAL_SUBROUTINE_CALL;
            case PascalParser.IdentifierExprContext identifierExpression ->
                PascalFragmentType.PASCAL_VARIABLE_REFERENCE;
            case PascalParser.LiteralExprContext literalExpression -> literalFragmentType(literalExpression);
            case PascalParser.RelOpContext relationalOperator -> PascalFragmentType.PASCAL_OPERATOR;
            case TerminalNode terminal -> terminalSourceFragmentType(terminal);
            default -> null;
        };
        return sourceFragmentType == null ? PascalFragmentType.PASCAL_SYNTAX : sourceFragmentType;
    }

    /** Recognizes declaration names, assignment targets and expression operators from their surrounding rule. */
    private PascalFragmentType terminalSourceFragmentType(TerminalNode terminal) {
        if (terminal.getSymbol().getType() == PascalLexer.ID) {
            return identifierFragmentType(terminal.getParent());
        }

        // Only operator terminals add a source role beyond the enclosing expression.
        Token terminalToken = terminal.getSymbol();
        return switch (terminal.getParent()) {
            case PascalParser.UnaryExprContext unaryExpression
            when unaryExpression.op == terminalToken -> PascalFragmentType.PASCAL_OPERATOR;
            case PascalParser.AdditiveExprContext additiveExpression
            when additiveExpression.op == terminalToken -> PascalFragmentType.PASCAL_OPERATOR;
            case PascalParser.MultiplicativeExprContext multiplicativeExpression
            when multiplicativeExpression.op == terminalToken -> PascalFragmentType.PASCAL_OPERATOR;
            default -> null;
        };
    }

    /** Distinguishes declared variables, parameters and assignment targets without duplicating expression fragments. */
    private PascalFragmentType identifierFragmentType(ParseTree parentNode) {
        return switch (parentNode) {
            case PascalParser.VarDeclarationContext declaration ->
                declaration.getParent().getParent() instanceof PascalParser.ProgramFileContext
                        ? PascalFragmentType.PASCAL_GLOBAL_VARIABLE
                        : PascalFragmentType.PASCAL_LOCAL_VARIABLE;
            case PascalParser.ParamContext parameter -> PascalFragmentType.PASCAL_PARAMETER;
            case PascalParser.AssignmentContext assignment -> PascalFragmentType.PASCAL_ASSIGNMENT_TARGET;
            default -> null;
        };
    }

    /** Categorizes literal expressions where the code generator associates their Jasmin output. */
    private PascalFragmentType literalFragmentType(PascalParser.LiteralExprContext literalExpression) {
        return switch (literalExpression.getStart().getType()) {
            case PascalLexer.INTEGER_LIT -> PascalFragmentType.PASCAL_INTEGER_CONSTANT;
            case PascalLexer.DOUBLE_LIT -> PascalFragmentType.PASCAL_DOUBLE_CONSTANT;
            case PascalLexer.STRING_LIT -> PascalFragmentType.PASCAL_STRING_CONSTANT;
            case PascalLexer.TRUE, PascalLexer.FALSE -> PascalFragmentType.PASCAL_BOOLEAN_CONSTANT;
            default -> throw new IllegalArgumentException("Unsupported Pascal literal: " + literalExpression.getText());
        };
    }

    /** Classifies rendered Jasmin blocks and instructions by their recorded kind. */
    private JasminFragmentType jasminFragmentType(String templateName) {
        return switch (templateName) {
            case "/programFile" -> JasminFragmentType.JASMIN_PROGRAM;
            case "/fieldDecl" -> JasminFragmentType.JASMIN_FIELD;
            case "/parameterDescriptor" -> JasminFragmentType.JASMIN_PARAMETER_TYPE;
            case "/functionDecl" -> JasminFragmentType.JASMIN_METHOD;
            case "/statementList" -> JasminFragmentType.JASMIN_STATEMENT_BLOCK;
            case "/assignment" -> JasminFragmentType.JASMIN_ASSIGNMENT_BLOCK;
            case "/returnValue" -> JasminFragmentType.JASMIN_RETURN;
            case "/storeLocal" -> JasminFragmentType.JASMIN_STORE_LOCAL;
            case "/loadLocal" -> JasminFragmentType.JASMIN_LOAD_LOCAL;
            case "/storeGlobal" -> JasminFragmentType.JASMIN_STORE_GLOBAL;
            case "/loadGlobal" -> JasminFragmentType.JASMIN_LOAD_GLOBAL;
            case "/constant" -> JasminFragmentType.JASMIN_CONSTANT;
            case "/binaryOp", "/instruction" -> JasminFragmentType.JASMIN_INSTRUCTION;
            case "/cast" -> JasminFragmentType.JASMIN_CAST;
            case "/ifStmt" -> JasminFragmentType.JASMIN_IF_BLOCK;
            case "/whileStmt" -> JasminFragmentType.JASMIN_WHILE_BLOCK;
            case "/writeln" -> JasminFragmentType.JASMIN_WRITELN_BLOCK;
            case "/callMethod" -> JasminFragmentType.JASMIN_METHOD_CALL;
            case "/comparison" -> JasminFragmentType.JASMIN_COMPARISON;
            case "/binaryExpression" -> JasminFragmentType.JASMIN_BINARY_EXPRESSION;
            case "/castExpression" -> JasminFragmentType.JASMIN_CAST_EXPRESSION;
            case "/unaryExpression" -> JasminFragmentType.JASMIN_UNARY_EXPRESSION;
            case "/booleanNot" -> JasminFragmentType.JASMIN_BOOLEAN_NOT;
            default -> throw new IllegalArgumentException("Unsupported Jasmin template: " + templateName);
        };
    }

    /** Resolves an inclusive UTF-16 range with an optional statement separator. Empty nodes and EOF have no span. */
    private Optional<SourceSpan> sourceSpan(
            ParseTree syntaxNode, SourceOffsetIndex sourceOffsets, Token statementSeparator) {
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

        // A statement separator is a sibling of the construct in the Pascal parse tree.
        if (statementSeparator != null) {
            stopToken = statementSeparator;
        }

        // Empty rules and EOF have no characters to select in the source representation.
        int startOffset = startToken.getStartIndex();
        int endOffsetExclusive = stopToken.getStopIndex() + 1;
        if (startOffset < 0 || endOffsetExclusive <= startOffset) {
            return Optional.empty();
        }
        return sourceOffsets.spanFromCodePoints(startOffset, endOffsetExclusive);
    }

    /** Keeps relation identifiers unique within this compilation trace. */
    private void relate(RelationType relationType, FragmentId sourceFragmentId, FragmentId targetFragmentId) {
        Relation relation = new Relation(
                new RelationId("PASCAL_RELATION_" + collectedRelations.size()),
                relationType,
                Set.of(sourceFragmentId),
                Set.of(targetFragmentId));
        collectedRelations.add(relation);
    }
}
