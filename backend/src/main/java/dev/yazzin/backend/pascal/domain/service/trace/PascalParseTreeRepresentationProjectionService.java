package dev.yazzin.backend.pascal.domain.service.trace;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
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
    /** Projects Pascal constructs with their collected fragment identities and display labels. */
    public Representation project(CollectedPascalCompilation collectedCompilation) {
        // Match parser nodes to the fragments recorded for the same node objects.
        List<PascalTreeFragment> treeFragments =
                collectedCompilation.observations().treeFragments();
        Map<ParseTree, Fragment> fragmentsByNode = indexTreeFragments(treeFragments);

        // Build the displayed tree and retain its observed fragment identities.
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
        // Every displayed parser node must have an observed fragment.
        Fragment fragment =
                Objects.requireNonNull(fragmentsByNode.get(parseTreeNode), "Parse-tree node was not observed");

        // Preserve the parser's child order in the displayed tree.
        List<TreeNode> children = new ArrayList<>();
        for (int childIndex = 0; childIndex < parseTreeNode.getChildCount(); childIndex++) {
            children.add(projectNode(parseTreeNode.getChild(childIndex), fragmentsByNode));
        }
        return new TreeNode(fragment.id(), labelFor(parseTreeNode), children);
    }

    /** Labels Pascal constructs with their role and source value. */
    private String labelFor(ParseTree parseTreeNode) {
        return switch (parseTreeNode) {
            case PascalParser.ProgramFileContext program ->
                "Program " + program.ID().getText();
            case PascalParser.MainBlockContext main -> "Main";
            case PascalParser.VarDeclarationBlockContext declarations -> "Variables";
            case PascalParser.VarDeclarationContext declaration -> "Variable declaration";
            case PascalParser.FunctionDeclContext function ->
                "Function " + function.ID().getText();
            case PascalParser.ProcedureDeclContext procedure ->
                "Procedure " + procedure.ID().getText();
            case PascalParser.ParamListContext parameters -> "Parameters";
            case PascalParser.ParamContext parameter -> "Parameter declaration";
            case PascalParser.TypeDeclContext type -> "Type " + type.getText();
            case PascalParser.StatementListContext statements -> "Statements";
            case PascalParser.CompoundStatementContext compound -> "Block";
            case PascalParser.AssignmentContext assignment -> "Assignment";
            case PascalParser.IfStatementContext ifStatement -> "If";
            case PascalParser.WhileStatementContext whileStatement -> "While";
            case PascalParser.WritelnStatementContext writeln -> "Writeln";
            case PascalParser.AdditiveExprContext expression -> "Binary expression";
            case PascalParser.MultiplicativeExprContext expression -> "Binary expression";
            case PascalParser.RelationalExprContext expression -> "Comparison";
            case PascalParser.UnaryExprContext expression -> "Unary expression";
            case PascalParser.ParenthesesExprContext expression -> "Parenthesized expression";
            case PascalParser.IdentifierExprContext identifier ->
                "Variable " + identifier.ID().getText();
            case PascalParser.LiteralExprContext literal -> literalLabel(literal);
            case PascalParser.RelOpContext operator -> "Operator " + operator.getText();
            case PascalParser.FunctionCallContext call -> "Call " + call.ID().getText();
            case PascalParser.FunctionCallExprContext call ->
                "Call " + call.ID().getText();
            case PascalParser.ArgListContext arguments -> "Arguments";
            case TerminalNode terminal -> terminalLabel(terminal);
            case ParserRuleContext context -> PascalParser.ruleNames[context.getRuleIndex()];
            default -> throw new IllegalArgumentException("Unsupported Pascal tree node");
        };
    }

    /** Shows the Pascal type and value of each literal expression. */
    private String literalLabel(PascalParser.LiteralExprContext literal) {
        String category = switch (literal.getStart().getType()) {
            case PascalLexer.INTEGER_LIT -> "Integer ";
            case PascalLexer.DOUBLE_LIT -> "Double ";
            case PascalLexer.STRING_LIT -> "String ";
            case PascalLexer.TRUE, PascalLexer.FALSE -> "Boolean ";
            default -> "Literal ";
        };
        return category + literal.getText();
    }

    /** Distinguishes assignment targets and operator tokens from other source names. */
    private String terminalLabel(TerminalNode terminal) {
        // Label identifiers by their role in the enclosing construct.
        if (terminal.getSymbol().getType() == PascalLexer.ID
                && terminal.getParent() instanceof PascalParser.AssignmentContext) {
            return "Target " + terminal.getText();
        }
        if (terminal.getSymbol().getType() == PascalLexer.ID
                && terminal.getParent() instanceof PascalParser.VarDeclarationContext declaration) {
            String scope = declaration.getParent().getParent() instanceof PascalParser.ProgramFileContext
                    ? "Static "
                    : "Local ";
            return scope + terminal.getText();
        }
        if (terminal.getSymbol().getType() == PascalLexer.ID
                && terminal.getParent() instanceof PascalParser.ParamContext) {
            return "Parameter " + terminal.getText();
        }

        // Keep operators distinct from operands and punctuation.
        if (terminal.getParent() instanceof PascalParser.UnaryExprContext
                || terminal.getParent() instanceof PascalParser.AdditiveExprContext
                || terminal.getParent() instanceof PascalParser.MultiplicativeExprContext) {
            return "Operator " + terminal.getText();
        }
        return terminal.getText();
    }
}
