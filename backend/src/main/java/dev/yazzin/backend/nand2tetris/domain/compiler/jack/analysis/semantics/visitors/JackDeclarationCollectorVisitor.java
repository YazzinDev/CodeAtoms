package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.visitors;

import static dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode.*;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.diagnostics.JackSemanticDiagnostics;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackClassScope;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackProgramSymbolTable;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParserBaseVisitor;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.*;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.antlr.v4.runtime.tree.TerminalNode;

/** Collects program-wide declarations before bodies need forward and cross-file references. */
@RequiredArgsConstructor
public final class JackDeclarationCollectorVisitor extends JackParserBaseVisitor<Void> {
    private final JackProgramSymbolTable symbolTable;
    private final JackSemanticDiagnostics diagnostics;

    private String className;
    private JackClassScope currentClassScope;

    /** Keeps the first class declaration and collects its storage and signatures without bodies. */
    @Override
    public Void visitClassDeclaration(JackParser.ClassDeclarationContext classDeclarationContext) {
        TerminalNode classNameNode = classDeclarationContext.IDENTIFIER();
        className = classNameNode.getText();
        if (symbolTable.containsClass(className)) {
            diagnostics.reportToken(DUPLICATE_CLASS, "Duplicate class '" + className + "'.", classNameNode.getSymbol());
            return null;
        }

        currentClassScope = symbolTable.declareClass(className);
        classDeclarationContext.classVarDec().forEach(this::visitClassVarDec);
        classDeclarationContext.subroutineDec().forEach(this::visitSubroutineDec);
        return null;
    }

    /** Reports duplicate class variables before registration can change their storage indices. */
    @Override
    public Void visitClassVarDec(JackParser.ClassVarDecContext classVariableDeclarationContext) {
        String variableTypeName = classVariableDeclarationContext.type().getText();
        JackType type = new JackType(variableTypeName);
        VariableKind kind = classVariableDeclarationContext.STATIC() != null ? VariableKind.STATIC : VariableKind.FIELD;
        for (TerminalNode nameNode : classVariableDeclarationContext.IDENTIFIER()) {
            String name = nameNode.getText();
            if (currentClassScope.containsVariable(name)) {
                diagnostics.reportToken(
                        DUPLICATE_CLASS_VARIABLE, "Duplicate class variable '" + name + "'.", nameNode.getSymbol());
                continue;
            }
            currentClassScope.declareVariable(name, type, kind);
        }
        return null;
    }

    /**
     * Captures the signature for calls while leaving parameter variables and locals to body checking.
     */
    @Override
    public Void visitSubroutineDec(JackParser.SubroutineDecContext subroutineDeclarationContext) {
        TerminalNode subroutineNameNode = subroutineDeclarationContext.IDENTIFIER();
        String name = subroutineNameNode.getText();
        String qualifiedName = className + "." + name;
        if (symbolTable.containsSubroutine(qualifiedName)) {
            diagnostics.reportToken(
                    DUPLICATE_FUNCTION,
                    "Duplicate subroutine '" + qualifiedName + "'.",
                    subroutineNameNode.getSymbol());
            return null;
        }

        String subroutineKindName =
                subroutineDeclarationContext.getStart().getText().toUpperCase(Locale.ROOT);
        SubroutineKind kind = SubroutineKind.valueOf(subroutineKindName);
        List<JackType> parameterTypes = subroutineDeclarationContext.parameterList().parameter().stream()
                .map(parameter -> {
                    String parameterTypeName = parameter.type().getText();
                    return new JackType(parameterTypeName);
                })
                .toList();
        String returnTypeName = subroutineDeclarationContext.returnType().getText();
        JackType returnType = new JackType(returnTypeName);
        SubroutineSymbol signature = new SubroutineSymbol(className, name, kind, returnType, parameterTypes);
        symbolTable.declareSubroutine(signature);
        return null;
    }
}
