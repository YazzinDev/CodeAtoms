package dev.yazzin.backend.pascal.domain.compiler;

import dev.yazzin.backend.pascal.domain.compiler.stups.compile.CodeGenerator;
import dev.yazzin.backend.pascal.domain.compiler.stups.compile.SymbolTable;
import dev.yazzin.backend.pascal.domain.compiler.stups.compile.Type;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser.StatementListContext;
import org.antlr.v4.runtime.tree.ParseTree;
import org.antlr.v4.runtime.tree.ParseTreeProperty;
import org.antlr.v4.runtime.tree.RuleNode;
import org.stringtemplate.v4.ST;

/** Observes Stups template results without changing its code generation. */
final class ObservedPascalCodeGeneratorVisitor extends CodeGenerator {
    private final PascalTemplateObserver pascalTemplateObserver;

    /** Keeps the observer local to one compiler run. */
    ObservedPascalCodeGeneratorVisitor(
            ParseTreeProperty<Type> nodeTypes,
            SymbolTable globalScope,
            String className,
            PascalTemplateObserver pascalTemplateObserver) {
        super(nodeTypes, globalScope, className);
        this.pascalTemplateObserver = pascalTemplateObserver;
    }

    /** Records results of explicit visitor calls, including nodes that share a template. */
    @Override
    public ST visit(ParseTree syntaxNode) {
        ST template = super.visit(syntaxNode);
        pascalTemplateObserver.templateAssociated(syntaxNode, template);
        return template;
    }

    /** Records results returned through ANTLR's default rule traversal. */
    @Override
    public ST visitChildren(RuleNode parentNode) {
        // Preserve ANTLR's child traversal and result aggregation.
        ST accumulatedTemplate = defaultResult();
        for (int childIndex = 0; childIndex < parentNode.getChildCount(); childIndex++) {
            if (!shouldVisitNextChild(parentNode, accumulatedTemplate)) {
                break;
            }
            ParseTree childNode = parentNode.getChild(childIndex);
            ST childTemplate = childNode.accept(this);
            pascalTemplateObserver.templateAssociated(childNode, childTemplate);
            accumulatedTemplate = aggregateResult(accumulatedTemplate, childTemplate);
        }
        return accumulatedTemplate;
    }

    /** Covers statement lists called directly by the Stups generator. */
    @Override
    public ST visitStatementList(StatementListContext context) {
        ST template = super.visitStatementList(context);
        pascalTemplateObserver.templateAssociated(context, template);
        return template;
    }
}
