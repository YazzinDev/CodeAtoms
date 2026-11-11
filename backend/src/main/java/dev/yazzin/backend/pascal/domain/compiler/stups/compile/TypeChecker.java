package dev.yazzin.backend.pascal.domain.compiler.stups.compile;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser.*;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParserBaseVisitor;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.function.BiConsumer;
import org.antlr.v4.runtime.Token;
import org.antlr.v4.runtime.tree.ParseTreeProperty;
import org.antlr.v4.runtime.tree.TerminalNode;

public class TypeChecker extends PascalParserBaseVisitor<Type> {

    /**
     * The current active symbol table for the scope being visited.
     */
    private SymbolTable currentScope = new SymbolTable(null);

    private SymbolTable globalScope;

    private final ParseTreeProperty<Type> nodeTypes = new ParseTreeProperty<>();

    public ParseTreeProperty<Type> getNodeTypes() {
        return nodeTypes;
    }

    /**
     * Flag indicating if any semantic errors were encountered during the visit.
     */
    private boolean hasErrors = false;

    private final BiConsumer<Token, String> diagnosticConsumer;

    public TypeChecker() {
        this((token, message) -> System.err.printf("Type Error: Line %d: %s%n", token.getLine(), message));
    }

    public TypeChecker(BiConsumer<Token, String> diagnosticConsumer) {
        this.diagnosticConsumer = diagnosticConsumer;
    }

    /**
     * Reports a semantic error with line number information.
     *
     * @param t      The token where the error occurred.
     * @param format The error message format string.
     * @param args   Arguments for the format string.
     */
    private void error(Token t, String format, Object... args) {
        hasErrors = true;
        String msg = String.format(format, args);
        diagnosticConsumer.accept(t, msg);
    }

    /**
     * Visits the program root. Implements a two-pass analysis:
     * 1. Register all function/procedure signatures globally to support forward references and recursion.
     * 2. Perform detailed type checking on variables, routine bodies, and the main block.
     */
    @Override
    public Type visitProgramFile(ProgramFileContext ctx) {
        // First Pass: Register signatures
        if (ctx.functionDeclaration() != null) {
            for (FunctionDeclarationContext funcCtx : ctx.functionDeclaration()) {
                registerSignature(funcCtx);
            }
        }

        // Second Pass: Visit variable blocks
        if (ctx.varDeclarationBlock() != null) {
            visit(ctx.varDeclarationBlock());
        }

        // Visit routine bodies
        if (ctx.functionDeclaration() != null) {
            for (FunctionDeclarationContext funcCtx : ctx.functionDeclaration()) {
                visit(funcCtx);
            }
        }

        this.globalScope = currentScope;

        // Visit main block
        visit(ctx.mainBlock());

        return Type.VOID;
    }

    /**
     * Checks a function declaration. Validates local variables, parameters,
     * and ensures the function name is assigned a value on all possible code paths.
     */
    @Override
    public Type visitFunctionDecl(FunctionDeclContext ctx) {
        String funcName = ctx.ID().getText();
        Type returnType = Type.valueOf(ctx.typeDecl().getText().toUpperCase());

        SymbolTable globalScope = currentScope;
        currentScope = new SymbolTable(globalScope);

        defineParamsInScope(ctx.paramList());
        currentScope.define(funcName, returnType);

        if (ctx.varDeclarationBlock() != null) visit(ctx.varDeclarationBlock());
        visit(ctx.statementList());

        if (!isReturnGuaranteed(ctx.statementList(), funcName)) {
            error(ctx.ID().getSymbol(), "Function '%s' must assign a return value on all paths.", funcName);
        }

        currentScope = globalScope;
        return Type.VOID;
    }

    /**
     * Checks a procedure declaration. Procedures have no return type and
     * thus do not require return value assignment checks.
     */
    @Override
    public Type visitProcedureDecl(ProcedureDeclContext ctx) {
        String procName = ctx.ID().getText();
        Type returnType = Type.VOID;

        List<Type> paramTypes = collectParamTypes(ctx.paramList());
        currentScope.defineFunction(procName, returnType, paramTypes);

        SymbolTable globalScope = currentScope;
        currentScope = new SymbolTable(globalScope);

        defineParamsInScope(ctx.paramList());

        if (ctx.varDeclarationBlock() != null) visit(ctx.varDeclarationBlock());
        visit(ctx.statementList());

        currentScope = globalScope;
        return Type.VOID;
    }

    /**
     * Validates function calls. Checks for existence, argument count, and type compatibility,
     * allowing implicit casts from Integer to Double.
     */
    @Override
    public Type visitFunctionCallExpr(FunctionCallExprContext ctx) {
        String funcName = ctx.ID().getText();
        Type returnType = checkFunctionCall(ctx.ID().getSymbol(), funcName, ctx.argList());

        if (returnType != null) {
            nodeTypes.put(ctx, returnType);
            return returnType;
        }

        nodeTypes.put(ctx, Type.ERROR);
        return Type.ERROR;
    }

    @Override
    public Type visitFunctionCall(FunctionCallContext ctx) {
        String funcName = ctx.ID().getText();
        checkFunctionCall(ctx.ID().getSymbol(), funcName, ctx.argList());
        return Type.VOID;
    }

    private Type checkFunctionCall(Token idToken, String funcName, ArgListContext argList) {
        Type returnType = currentScope.resolve(funcName);
        if (returnType == null) {
            error(idToken, "Function '%s' has not been declared.", funcName);
            return Type.ERROR;
        }

        List<Type> expectedParams = currentScope.resolveParameters(funcName);
        List<ExpressionContext> argsPassed = (argList != null) ? argList.expression() : Collections.emptyList();

        if (expectedParams.size() != argsPassed.size()) {
            error(
                    idToken,
                    "Function '%s' expects %d arguments, but got %d.",
                    funcName,
                    expectedParams.size(),
                    argsPassed.size());
            return Type.ERROR;
        }

        for (int i = 0; i < expectedParams.size(); i++) {
            Type expectedType = expectedParams.get(i);
            ExpressionContext argExpr = argsPassed.get(i);
            Type actualType = visit(argExpr);

            if (actualType != Type.ERROR && !expectedType.isCompatibleWith(actualType)) {
                error(
                        argExpr.start,
                        "Argument %d mismatch: Can't pass %s to parameter of type %s.",
                        (i + 1),
                        actualType,
                        expectedType);
            }
        }
        return returnType;
    }

    /**
     * Handles variable declarations and optional immediate assignments.
     */
    @Override
    public Type visitVarDeclaration(VarDeclarationContext ctx) {
        String typeName = ctx.typeDecl().getText().toUpperCase();
        Type type = Type.valueOf(typeName);

        for (TerminalNode idNode : ctx.ID()) {
            String varName = idNode.getText();
            if (currentScope.isDefinedLocally(varName)) {
                error(idNode.getSymbol(), "Variable '%s' is already defined.", varName);
            } else {
                currentScope.define(varName, type);
                if (ctx.expression() != null) {
                    Type exprType = visit(ctx.expression());
                    if (!type.isCompatibleWith(exprType)) {
                        error(
                                ctx.EQUAL().getSymbol(),
                                "Can't assign %s to variable '%s' of type %s.",
                                exprType,
                                varName,
                                type);
                    }
                }
            }
        }
        return type;
    }

    /**
     * Validates addition, subtraction, and boolean "OR" operations.
     */
    @Override
    public Type visitAdditiveExpr(AdditiveExprContext ctx) {
        Type left = visit(ctx.expression(0));
        Type right = visit(ctx.expression(1));
        String op = ctx.op.getText();

        if (left == Type.ERROR || right == Type.ERROR) {
            nodeTypes.put(ctx, Type.ERROR);
            return Type.ERROR;
        }

        if (op.equalsIgnoreCase("or")) {
            if (left == Type.BOOLEAN && right == Type.BOOLEAN) {
                nodeTypes.put(ctx, Type.BOOLEAN);
                return Type.BOOLEAN;
            }
        } else {
            Type resultType = getArithmeticResultType(left, right);
            if (resultType != null) {
                nodeTypes.put(ctx, resultType);
                return resultType;
            }
        }

        error(ctx.op, "Operation not supported for types %s and %s.", left, right);
        nodeTypes.put(ctx, Type.ERROR);
        return Type.ERROR;
    }

    /**
     * Validates variable assignments and ensures type compatibility.
     */
    @Override
    public Type visitAssignment(AssignmentContext ctx) {
        String varName = ctx.ID().getText();
        Type varType = currentScope.resolve(varName);

        if (varType == null) {
            error(ctx.ID().getSymbol(), "Variable '%s' has not been declared.", varName);
            return Type.ERROR;
        }

        Type exprType = visit(ctx.expression());
        if (!varType.isCompatibleWith(exprType)) {
            error(
                    ctx.ASSIGN().getSymbol(),
                    "Type mismatch: Can't assign %s to variable of type %s.",
                    exprType,
                    varType);
        }

        return varType;
    }

    /**
     * Determines the type of literal values.
     */
    @Override
    public Type visitLiteralExpr(LiteralExprContext ctx) {
        Type t = Type.ERROR;
        if (ctx.literal().INTEGER_LIT() != null) t = Type.INTEGER;
        else if (ctx.literal().DOUBLE_LIT() != null) t = Type.DOUBLE;
        else if (ctx.literal().STRING_LIT() != null) t = Type.STRING;
        else if (ctx.literal().TRUE() != null || ctx.literal().FALSE() != null) t = Type.BOOLEAN;

        nodeTypes.put(ctx, t);
        return t;
    }

    /**
     * Checks if an identifier is declared and returns its type.
     */
    @Override
    public Type visitIdentifierExpr(IdentifierExprContext ctx) {
        String name = ctx.ID().getText();
        Type type = currentScope.resolve(name);
        if (type == null) {
            error(ctx.ID().getSymbol(), "Variable '%s' used but not declared.", name);
            nodeTypes.put(ctx, Type.ERROR);
            return Type.ERROR;
        }
        nodeTypes.put(ctx, type);
        return type;
    }

    /**
     * Validates multiplication, division, modulo, and boolean "AND" operations.
     */
    @Override
    public Type visitMultiplicativeExpr(MultiplicativeExprContext ctx) {
        Type left = visit(ctx.expression(0));
        Type right = visit(ctx.expression(1));
        String op = ctx.op.getText();

        if (left == Type.ERROR || right == Type.ERROR) {
            nodeTypes.put(ctx, Type.ERROR);
            return Type.ERROR;
        }

        if (op.equalsIgnoreCase("and")) {
            if (left == Type.BOOLEAN && right == Type.BOOLEAN) {
                nodeTypes.put(ctx, Type.BOOLEAN);
                return Type.BOOLEAN;
            }
        } else if (op.equalsIgnoreCase("mod")) {
            if (left == Type.INTEGER && right == Type.INTEGER) {
                nodeTypes.put(ctx, Type.INTEGER);
                return Type.INTEGER;
            }
        } else {
            Type resultType = getArithmeticResultType(left, right);
            if (resultType != null) {
                nodeTypes.put(ctx, resultType);
                return resultType;
            }
        }

        error(ctx.op, "Operation not supported for types %s and %s.", left, right);
        nodeTypes.put(ctx, Type.ERROR);
        return Type.ERROR;
    }

    /**
     * Validates relational operators (=, <>, <, >, <=, >=) for supported types.
     */
    @Override
    public Type visitRelationalExpr(RelationalExprContext ctx) {
        Type left = visit(ctx.expression(0));
        Type right = visit(ctx.expression(1));
        String op = ctx.relOp().getText();

        if (left == Type.ERROR || right == Type.ERROR) {
            nodeTypes.put(ctx, Type.ERROR);
            return Type.ERROR;
        }

        boolean areNumbers =
                (left == Type.INTEGER || left == Type.DOUBLE) && (right == Type.INTEGER || right == Type.DOUBLE);

        if (areNumbers) {
            nodeTypes.put(ctx, Type.BOOLEAN);
            return Type.BOOLEAN;
        }

        if (left == Type.BOOLEAN && right == Type.BOOLEAN) {
            if (op.equals("=") || op.equals("<>")) {
                nodeTypes.put(ctx, Type.BOOLEAN);
                return Type.BOOLEAN;
            }
        }

        if (left == Type.STRING && right == Type.STRING) {
            if (op.equals("=") || op.equals("<>")) {
                nodeTypes.put(ctx, Type.BOOLEAN);
                return Type.BOOLEAN;
            }
        }

        error(ctx.relOp().getStart(), "Operation not supported for types %s and %s.", left, right);
        nodeTypes.put(ctx, Type.ERROR);
        return Type.ERROR;
    }

    /**
     * Validates unary operators ("not", +, -).
     */
    @Override
    public Type visitUnaryExpr(UnaryExprContext ctx) {
        Type type = visit(ctx.expression());
        String op = ctx.op.getText();

        if (type == Type.ERROR) {
            nodeTypes.put(ctx, Type.ERROR);
            return Type.ERROR;
        }

        if (op.equalsIgnoreCase("not")) {
            if (type == Type.BOOLEAN) {
                nodeTypes.put(ctx, Type.BOOLEAN);
                return Type.BOOLEAN;
            }
        } else if (op.equals("+") || op.equals("-")) {
            if (type == Type.INTEGER || type == Type.DOUBLE) {
                nodeTypes.put(ctx, type);
                return type;
            }
        }

        error(ctx.op, "Operation '%s' not supported for type %s.", op, type);
        nodeTypes.put(ctx, Type.ERROR);
        return Type.ERROR;
    }

    @Override
    public Type visitParenthesesExpr(ParenthesesExprContext ctx) {
        Type type = visit(ctx.expression());
        nodeTypes.put(ctx, type);
        return type;
    }

    /**
     * Ensures the 'if' condition is boolean and visits both branches.
     */
    @Override
    public Type visitIfStatement(IfStatementContext ctx) {
        Type conditionType = visit(ctx.expression());
        if (conditionType != Type.BOOLEAN && conditionType != Type.ERROR) {
            error(ctx.expression().start, "If condition must be of type BOOLEAN, got %s.", conditionType);
        }
        visit(ctx.statement(0));
        if (ctx.statement(1) != null) visit(ctx.statement(1));
        return Type.VOID;
    }

    /**
     * Ensures the "while" condition is boolean and visits the loop body.
     */
    @Override
    public Type visitWhileStatement(WhileStatementContext ctx) {
        Type conditionType = visit(ctx.expression());
        if (conditionType != Type.BOOLEAN && conditionType != Type.ERROR) {
            error(ctx.expression().start, "While condition must be of type BOOLEAN, got %s.", conditionType);
        }
        visit(ctx.statement());
        return Type.VOID;
    }

    /**
     * Visits the expression to be printed in a writeln statement.
     */
    @Override
    public Type visitWritelnStatement(WritelnStatementContext ctx) {
        visit(ctx.expression());
        return Type.VOID;
    }

    /**
     * Returns true if semantic errors were found.
     */
    public boolean hasErrors() {
        return hasErrors;
    }

    /**
     * Resolves the resulting type of an arithmetic operation between two types.
     */
    private Type getArithmeticResultType(Type left, Type right) {
        if (left == Type.INTEGER && right == Type.INTEGER) return Type.INTEGER;
        if ((left == Type.DOUBLE || left == Type.INTEGER) && (right == Type.DOUBLE || right == Type.INTEGER))
            return Type.DOUBLE;
        return null;
    }

    /**
     * Helper to extract parameter types from a parameter list context.
     */
    private List<Type> collectParamTypes(ParamListContext paramList) {
        List<Type> types = new ArrayList<>();
        if (paramList != null) {
            for (ParamContext p : paramList.param()) {
                Type t = Type.valueOf(p.typeDecl().getText().toUpperCase());
                for (int i = 0; i < p.ID().size(); i++) {
                    types.add(t);
                }
            }
        }
        return types;
    }

    /**
     * Defines all parameters in the current local scope.
     */
    private void defineParamsInScope(ParamListContext paramList) {
        if (paramList != null) {
            for (ParamContext p : paramList.param()) {
                Type t = Type.valueOf(p.typeDecl().getText().toUpperCase());
                for (TerminalNode id : p.ID()) {
                    currentScope.define(id.getText(), t);
                }
            }
        }
    }

    /**
     * Scans a routine declaration to register its name and signature globally.
     */
    private void registerSignature(FunctionDeclarationContext ctx) {
        if (ctx.functionDecl() != null) {
            FunctionDeclContext f = ctx.functionDecl();
            String name = f.ID().getText();
            Type retType = Type.valueOf(f.typeDecl().getText().toUpperCase());
            List<Type> params = collectParamTypes(f.paramList());
            currentScope.defineFunction(name, retType, params);
        } else if (ctx.procedureDecl() != null) {
            ProcedureDeclContext p = ctx.procedureDecl();
            String name = p.ID().getText();
            List<Type> params = collectParamTypes(p.paramList());
            currentScope.defineFunction(name, Type.VOID, params);
        }
    }

    /**
     * Recursively checks if a return value is guaranteed in a list of statements.
     */
    private boolean isReturnGuaranteed(StatementListContext ctx, String funcName) {
        if (ctx == null) return false;
        for (StatementContext st : ctx.statement()) {
            if (isGuaranteedInStatement(st, funcName)) return true;
        }
        return false;
    }

    /**
     * Checks a single statement for a guaranteed return value assignment.
     */
    private boolean isGuaranteedInStatement(StatementContext st, String funcName) {
        if (st == null) return false;

        // Direct assignment to function name
        if (st.assignment() != null && st.assignment().ID().getText().equals(funcName)) return true;

        // Compound block (begin-end)
        if (st.compoundStatement() != null) {
            return isReturnGuaranteed(st.compoundStatement().statementList(), funcName);
        }

        // If-Else path coverage
        if (st.ifStatement() != null) {
            IfStatementContext ifCtx = st.ifStatement();
            // If there is no else, return is not guaranteed for the "false" path
            if (ifCtx.ELSE() == null) return false;

            // Return is guaranteed only if BOTH branches assign a value
            return isGuaranteedInStatement(ifCtx.statement(0), funcName)
                    && isGuaranteedInStatement(ifCtx.statement(1), funcName);
        }

        return false;
    }

    public SymbolTable getGlobalScope() {
        return globalScope;
    }
}
