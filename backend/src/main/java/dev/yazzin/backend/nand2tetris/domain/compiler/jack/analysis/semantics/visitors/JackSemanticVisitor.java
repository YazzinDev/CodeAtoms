package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.visitors;

import static dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode.*;

import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.diagnostics.JackSemanticDiagnostics;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackProgramSymbolTable;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols.JackSubroutineScope;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParser;
import dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.generated.JackParserBaseVisitor;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.*;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.antlr.v4.runtime.Token;
import org.antlr.v4.runtime.tree.TerminalNode;

/**
 * Checks declarations and uses in the parse tree. Statement results indicate whether the statement
 * returns on every execution path.
 */
@RequiredArgsConstructor
public final class JackSemanticVisitor extends JackParserBaseVisitor<Boolean> {
    private final JackProgramSymbolTable symbolTable;
    private final JackSemanticDiagnostics diagnostics;

    private String className;
    private JackSubroutineScope currentSubroutineScope;
    private SubroutineKind currentSubroutineKind;
    private boolean currentSubroutineReturnsVoid;

    /** Expressions and declarations do not terminate the surrounding statement sequence. */
    @Override
    protected Boolean defaultResult() {
        return false;
    }

    /** Retains the enclosing class while ANTLR visits class variables and subroutines. */
    @Override
    public Boolean visitClassDeclaration(JackParser.ClassDeclarationContext classDeclarationContext) {
        className = classDeclarationContext.IDENTIFIER().getText();
        return visitChildren(classDeclarationContext);
    }

    /** Checks class variable types after all program classes have been declared. */
    @Override
    public Boolean visitClassVarDec(JackParser.ClassVarDecContext classVariableDeclarationContext) {
        checkDeclaredTypeExists(classVariableDeclarationContext.type());
        return false;
    }

    /** Creates a retained scope and checks all paths without imposing returns on nested blocks. */
    @Override
    public Boolean visitSubroutineDec(JackParser.SubroutineDecContext subroutineDeclarationContext) {
        // Establish the scope and return form used while visiting this subroutine.
        String subroutineKindName =
                subroutineDeclarationContext.getStart().getText().toUpperCase(Locale.ROOT);
        currentSubroutineKind = SubroutineKind.valueOf(subroutineKindName);
        TerminalNode subroutineNameNode = subroutineDeclarationContext.IDENTIFIER();
        String subroutineName = subroutineNameNode.getText();
        currentSubroutineScope = symbolTable.createSubroutineScope(className, subroutineName, currentSubroutineKind);
        currentSubroutineReturnsVoid = subroutineDeclarationContext.returnType().VOID() != null;

        // Check the signature and register variables before checking their uses in statements.
        checkDeclaredReturnType(subroutineDeclarationContext);
        subroutineDeclarationContext.parameterList().parameter().forEach(this::visitParameter);
        JackParser.SubroutineBodyContext subroutineBody = subroutineDeclarationContext.subroutineBody();
        subroutineBody.varDec().forEach(this::visitVarDec);

        // Check the body and report if any path can reach its end without returning.
        JackParser.StatementsContext statements = subroutineBody.statements();
        boolean allPathsReturn = checkStatementsAndReturnFlow(statements);
        if (!allPathsReturn) {
            diagnostics.reportToken(
                    MISSING_RETURN, "Subroutine can reach its end without returning.", subroutineNameNode.getSymbol());
        }

        return false;
    }

    /**
     * Checks that a non-void return type exists and that a constructor returns its enclosing class.
     */
    private void checkDeclaredReturnType(JackParser.SubroutineDecContext subroutineDeclarationContext) {
        JackParser.ReturnTypeContext returnType = subroutineDeclarationContext.returnType();
        if (returnType.type() != null) {
            checkDeclaredTypeExists(returnType.type());
        }

        if (currentSubroutineKind == SubroutineKind.CONSTRUCTOR
                && !returnType.getText().equals(className)) {
            diagnostics.reportContext(
                    INVALID_CONSTRUCTOR_TYPE, "A constructor must return its enclosing class.", returnType);
        }
    }

    /** Registers explicit parameters, keeping the method receiver's implicit slot separate. */
    @Override
    public Boolean visitParameter(JackParser.ParameterContext parameterContext) {
        checkDeclaredTypeExists(parameterContext.type());

        TerminalNode parameterNameNode = parameterContext.IDENTIFIER();
        String name = parameterNameNode.getText();
        if (currentSubroutineScope.containsSubroutineVariable(name)) {
            diagnostics.reportToken(
                    DUPLICATE_PARAMETER, "Duplicate parameter '" + name + "'.", parameterNameNode.getSymbol());
            return false;
        }

        String parameterTypeName = parameterContext.type().getText();
        JackType parameterType = new JackType(parameterTypeName);
        currentSubroutineScope.declareParameter(name, parameterType);
        return false;
    }

    /** Reports duplicate locals without skipping later names in a comma-separated declaration. */
    @Override
    public Boolean visitVarDec(JackParser.VarDecContext localVariableDeclarationContext) {
        checkDeclaredTypeExists(localVariableDeclarationContext.type());
        String variableTypeName = localVariableDeclarationContext.type().getText();
        JackType type = new JackType(variableTypeName);

        for (TerminalNode nameNode : localVariableDeclarationContext.IDENTIFIER()) {
            String name = nameNode.getText();
            if (currentSubroutineScope.containsSubroutineVariable(name)) {
                diagnostics.reportToken(DUPLICATE_LOCAL, "Duplicate local '" + name + "'.", nameNode.getSymbol());
                continue;
            }

            currentSubroutineScope.declareLocalVariable(name, type);
        }

        return false;
    }

    /** Continues checking unreachable statements while preserving the first guaranteed return. */
    private boolean checkStatementsAndReturnFlow(JackParser.StatementsContext statementsContext) {
        boolean allPathsReturn = false;
        for (JackParser.StatementContext statement : statementsContext.statement()) {
            if (allPathsReturn) {
                diagnostics.reportContext(UNREACHABLE_STATEMENT, "Statement follows a guaranteed return.", statement);
            }

            // Keep checking unreachable code so its own errors are reported as well.
            boolean statementReturns = visit(statement);
            if (statementReturns) {
                allPathsReturn = true;
            }
        }

        return allPathsReturn;
    }

    /** A conditional guarantees a return only when both alternatives guarantee one. */
    @Override
    public Boolean visitIfStatement(JackParser.IfStatementContext ifStatementContext) {
        visitExpression(ifStatementContext.expression());

        boolean thenReturns = checkStatementsAndReturnFlow(ifStatementContext.statements(0));
        if (ifStatementContext.ELSE() == null) {
            return false;
        }

        boolean elseReturns = checkStatementsAndReturnFlow(ifStatementContext.statements(1));
        return thenReturns && elseReturns;
    }

    /** Checks the loop body but assumes the loop may execute zero times. */
    @Override
    public Boolean visitWhileStatement(JackParser.WhileStatementContext whileStatementContext) {
        visitExpression(whileStatementContext.expression());
        checkStatementsAndReturnFlow(whileStatementContext.statements());
        return false;
    }

    /** Checks writes and every index/value expression even when the target is unknown. */
    @Override
    public Boolean visitLetStatement(JackParser.LetStatementContext letStatementContext) {
        Token variableNameToken = letStatementContext.IDENTIFIER().getSymbol();
        checkVariableIsDeclaredAndAccessible(variableNameToken);

        letStatementContext.expression().forEach(this::visitExpression);
        return false;
    }

    /**
     * Checks the call directly because visitSubroutineCall rejects void calls. A do statement ignores
     * the return value, so void calls are allowed here.
     */
    @Override
    public Boolean visitDoStatement(JackParser.DoStatementContext doStatementContext) {
        JackParser.SubroutineCallContext subroutineCall = doStatementContext.subroutineCall();
        checkCallMatchesSubroutineSignature(subroutineCall, false);

        // Argument errors are independent of whether the call target is valid.
        JackParser.ExpressionListContext arguments = subroutineCall.expressionList();
        visitExpressionList(arguments);
        return false;
    }

    /** Checks return form and visits the expression even when its form is invalid. */
    @Override
    public Boolean visitReturnStatement(JackParser.ReturnStatementContext returnStatementContext) {
        if (currentSubroutineReturnsVoid && returnStatementContext.expression() != null) {
            diagnostics.reportContext(
                    INVALID_RETURN, "A void subroutine must use a bare return.", returnStatementContext);
        }
        if (!currentSubroutineReturnsVoid && returnStatementContext.expression() == null) {
            diagnostics.reportContext(
                    INVALID_RETURN, "A value-returning subroutine must return a value.", returnStatementContext);
        }

        // An invalid return form must not hide errors inside its expression.
        if (returnStatementContext.expression() != null) {
            visitExpression(returnStatementContext.expression());
        }
        return true;
    }

    /** Rejects out-of-range digits before AST construction converts them to Java int. */
    @Override
    public Boolean visitIntegerTerm(JackParser.IntegerTermContext integerTermContext) {
        try {
            if (Integer.parseInt(integerTermContext.getText()) <= 32767) {
                return false;
            }
        } catch (NumberFormatException ignored) {
            // The lexer guarantees digits. Conversion failure therefore means numeric overflow.
        }

        diagnostics.reportContext(
                INVALID_INTEGER_LITERAL, "Integer literal must be between 0 and 32767.", integerTermContext);
        return false;
    }

    /** Checks reads against the current subroutine and its enclosing class. */
    @Override
    public Boolean visitVariableTerm(JackParser.VariableTermContext variableTermContext) {
        Token variableNameToken = variableTermContext.IDENTIFIER().getSymbol();
        checkVariableIsDeclaredAndAccessible(variableNameToken);
        return false;
    }

    /** Visits array indices even when the array name is invalid. */
    @Override
    public Boolean visitArrayTerm(JackParser.ArrayTermContext arrayTermContext) {
        Token arrayNameToken = arrayTermContext.IDENTIFIER().getSymbol();
        checkVariableIsDeclaredAndAccessible(arrayNameToken);

        visitExpression(arrayTermContext.expression());
        return false;
    }

    /** Class functions have no current object to use as this. */
    @Override
    public Boolean visitKeywordTerm(JackParser.KeywordTermContext keywordTermContext) {
        if (keywordTermContext.keywordConstant().THIS() != null && currentSubroutineKind == SubroutineKind.FUNCTION) {
            diagnostics.reportContext(
                    INSTANCE_ACCESS_IN_FUNCTION, "A function has no current object.", keywordTermContext);
        }

        return false;
    }

    /**
     * Do statements check their outer call directly, so only calls within expressions reach this
     * visitor method and require a value. Arguments are still checked when the call target is
     * invalid.
     */
    @Override
    public Boolean visitSubroutineCall(JackParser.SubroutineCallContext subroutineCallContext) {
        checkCallMatchesSubroutineSignature(subroutineCallContext, true);

        visitExpressionList(subroutineCallContext.expressionList());
        return false;
    }

    /**
     * Checks that the called subroutine exists and accepts the receiver, argument count and use of
     * its return value.
     */
    private void checkCallMatchesSubroutineSignature(
            JackParser.SubroutineCallContext subroutineCallContext, boolean returnValueRequired) {
        // Subroutines are stored as ClassName.subroutineName. A call may use the current class,
        // a class name before the dot, or a variable whose type gives us the class.
        String targetClass = resolveCallTargetClassName(subroutineCallContext);
        if (targetClass == null) {
            return;
        }

        int subroutineNameIndex = subroutineCallContext.IDENTIFIER().size() - 1;
        TerminalNode nameNode = subroutineCallContext.IDENTIFIER(subroutineNameIndex);
        String qualifiedName = targetClass + "." + nameNode.getText();
        SubroutineSymbol targetSubroutine = symbolTable.resolveSubroutine(qualifiedName);
        if (targetSubroutine == null) {
            diagnostics.reportToken(
                    UNKNOWN_FUNCTION, "Unknown subroutine '" + qualifiedName + "'.", nameNode.getSymbol());
            return;
        }

        checkCallFormMatchesSubroutineKind(subroutineCallContext, targetSubroutine);

        // Compare arguments supplied by this call with parameters declared in the symbol table.
        // The object used for a method call is not counted in either list.
        int actualArgumentCount =
                subroutineCallContext.expressionList().expression().size();
        int expectedParameterCount = targetSubroutine.parameterTypes().size();
        if (actualArgumentCount != expectedParameterCount) {
            diagnostics.reportContext(
                    INVALID_ARGUMENT_COUNT,
                    "Expected " + expectedParameterCount + " arguments for '" + qualifiedName + "'.",
                    subroutineCallContext);
        }

        // A do statement may discard a void result, but an expression needs a value.
        if (returnValueRequired && targetSubroutine.returnType().equals(JackType.VOID)) {
            diagnostics.reportContext(
                    VOID_EXPRESSION,
                    "Void subroutine '" + qualifiedName + "' has no expression value.",
                    subroutineCallContext);
        }
    }

    /**
     * Finds the class containing the called subroutine. For player.move(), the class comes from the
     * type of player. For Player.new(), it is Player. A call without a dot uses the current class.
     */
    private String resolveCallTargetClassName(JackParser.SubroutineCallContext subroutineCallContext) {
        if (subroutineCallContext.DOT() == null) {
            return className;
        }

        // A variable with this name takes precedence over a class with the same name.
        TerminalNode qualifier = subroutineCallContext.IDENTIFIER(0);
        VariableSymbol receiver = currentSubroutineScope.resolveVariable(qualifier.getText());
        if (receiver != null) {
            checkFieldAccessHasReceiver(receiver, qualifier.getSymbol());
            if (!receiver.type().isClassType()) {
                diagnostics.reportToken(
                        INVALID_RECEIVER, "A primitive value cannot receive a method call.", qualifier.getSymbol());
                return null;
            }
            return receiver.type().name();
        }

        // Without a matching variable, the qualifier must name a known class.
        if (!symbolTable.containsClass(qualifier.getText())) {
            diagnostics.reportToken(
                    UNKNOWN_CLASS, "Unknown class '" + qualifier.getText() + "'.", qualifier.getSymbol());
            return null;
        }
        return qualifier.getText();
    }

    /**
     * The receiver is the object a method is called on, such as player in player.move(). Methods need
     * an object, either explicit or implicit through this. Functions and constructors need a class
     * name.
     */
    private void checkCallFormMatchesSubroutineKind(
            JackParser.SubroutineCallContext subroutineCallContext, SubroutineSymbol targetSubroutine) {
        // move() uses this implicitly. player.move() uses the object stored in player.
        boolean usesImplicitThis = subroutineCallContext.DOT() == null;
        boolean usesObjectVariable = false;
        if (!usesImplicitThis) {
            String qualifier = subroutineCallContext.IDENTIFIER(0).getText();
            usesObjectVariable = currentSubroutineScope.resolveVariable(qualifier) != null;
        }

        boolean usesObject = usesImplicitThis || usesObjectVariable;
        if (usesObject && targetSubroutine.kind() != SubroutineKind.METHOD) {
            diagnostics.reportContext(
                    INVALID_RECEIVER,
                    "Functions and constructors require a class-qualified call.",
                    subroutineCallContext);
        }
        if (!usesObject && targetSubroutine.kind() == SubroutineKind.METHOD) {
            diagnostics.reportContext(
                    INVALID_RECEIVER, "A method call requires an object receiver.", subroutineCallContext);
        }

        // A class function has no current object for an unqualified method call.
        if (usesImplicitThis && currentSubroutineKind == SubroutineKind.FUNCTION) {
            diagnostics.reportContext(
                    INSTANCE_ACCESS_IN_FUNCTION, "A function has no implicit object receiver.", subroutineCallContext);
        }
    }

    /** Reports unknown variables and forbids field access without a current object. */
    private void checkVariableIsDeclaredAndAccessible(Token variableNameToken) {
        VariableSymbol variableSymbol = currentSubroutineScope.resolveVariable(variableNameToken.getText());
        if (variableSymbol == null) {
            diagnostics.reportToken(
                    UNKNOWN_VARIABLE, "Unknown variable '" + variableNameToken.getText() + "'.", variableNameToken);
            return;
        }

        checkFieldAccessHasReceiver(variableSymbol, variableNameToken);
    }

    /**
     * Static storage is available to functions, but instance fields require a method or constructor.
     */
    private void checkFieldAccessHasReceiver(VariableSymbol variableSymbol, Token variableNameToken) {
        if (variableSymbol.kind() == VariableKind.FIELD && currentSubroutineKind == SubroutineKind.FUNCTION) {
            diagnostics.reportToken(
                    INSTANCE_ACCESS_IN_FUNCTION, "A function cannot access an instance field.", variableNameToken);
        }
    }

    /**
     * Checks that a declared type names a known class unless it is a primitive type. The grammar
     * already recognizes primitive types.
     */
    private void checkDeclaredTypeExists(JackParser.TypeContext declaredTypeContext) {
        if (declaredTypeContext.IDENTIFIER() != null && !symbolTable.containsClass(declaredTypeContext.getText())) {
            diagnostics.reportContext(
                    UNKNOWN_TYPE, "Unknown class type '" + declaredTypeContext.getText() + "'.", declaredTypeContext);
        }
    }
}
