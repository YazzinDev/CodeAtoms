package dev.yazzin.backend.pascal.domain.compiler.stups.compile;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser.*;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParserBaseVisitor;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BiConsumer;
import org.antlr.v4.runtime.tree.ParseTree;
import org.antlr.v4.runtime.tree.ParseTreeProperty;
import org.antlr.v4.runtime.tree.RuleNode;
import org.antlr.v4.runtime.tree.TerminalNode;
import org.stringtemplate.v4.ST;
import org.stringtemplate.v4.STGroup;
import org.stringtemplate.v4.STGroupFile;

public class CodeGenerator extends PascalParserBaseVisitor<ST> {

    private final STGroup stGroup = new STGroupFile("templates/pascal/pascal_codegen.stg");
    private final BiConsumer<ParseTree, ST> templateObserver;
    private final ParseTreeProperty<Type> nodeTypes;
    private final SymbolTable globalScope;
    private final String className;
    private int labelCounter = 0;
    private int localSlotCounter = 0;

    private Map<String, Integer> currentLocals = new HashMap<>();
    private Map<String, Type> varTypes = new HashMap<>();

    public CodeGenerator(ParseTreeProperty<Type> nodeTypes, SymbolTable globalScope, String className) {
        this(nodeTypes, globalScope, className, (syntaxNode, template) -> {});
    }

    /** Reports source and template associations while retaining the generated Jasmin output. */
    public CodeGenerator(
            ParseTreeProperty<Type> nodeTypes,
            SymbolTable globalScope,
            String className,
            BiConsumer<ParseTree, ST> templateObserver) {
        this.templateObserver = templateObserver;
        this.nodeTypes = nodeTypes;
        this.globalScope = globalScope;
        this.className = className;
    }

    /** Associates nodes passed to visit with their generated templates. */
    @Override
    public ST visit(ParseTree syntaxNode) {
        ST template = super.visit(syntaxNode);
        // Links visited constructs to their output, for example a literal to its constant template.
        templateObserver.accept(syntaxNode, template);
        return template;
    }

    /** Overwritten version, functionally the same as the ANTLR function, but using our overwritten visit method to observe. */
    @Override
    public ST visitChildren(RuleNode parentNode) {
        ST accumulatedTemplate = defaultResult();
        for (int childIndex = 0; childIndex < parentNode.getChildCount(); childIndex++) {
            if (!shouldVisitNextChild(parentNode, accumulatedTemplate)) {
                break;
            }
            ParseTree childNode = parentNode.getChild(childIndex);
            ST childTemplate = visit(childNode);
            accumulatedTemplate = aggregateResult(accumulatedTemplate, childTemplate);
        }
        return accumulatedTemplate;
    }

    @Override
    public ST visitProgramFile(ProgramFileContext ctx) {

        // Add class header
        ST programST = stGroup.getInstanceOf("programFile");
        programST.add("className", className);

        // Add global fields
        List<ST> fieldSTs = new ArrayList<>();
        if (ctx.varDeclarationBlock() != null) {
            for (VarDeclarationContext varCtx : ctx.varDeclarationBlock().varDeclaration()) {
                String rawType = varCtx.typeDecl().getText();
                Type type = Type.valueOf(rawType.toUpperCase());

                for (TerminalNode idNode : varCtx.ID()) {
                    String varName = idNode.getText();
                    currentLocals.put(varName, -1);
                    varTypes.put(varName, type);

                    String desc = getDescriptor(type);

                    ST fieldST = stGroup.getInstanceOf("fieldDecl");
                    fieldST.add("name", varName);
                    fieldST.add("descriptor", desc);
                    // Links a global variable to its field declaration, for example x to .field public static x I.
                    templateObserver.accept(idNode, fieldST);
                    fieldSTs.add(fieldST);
                }
            }
        }
        programST.add("fields", fieldSTs);

        // Add functions
        List<ST> functionSTs = new ArrayList<>();
        for (FunctionDeclarationContext funcCtx : ctx.functionDeclaration()) {
            functionSTs.add(visit(funcCtx));
        }
        programST.add("functions", functionSTs);

        // Add main block, local counter at 1 because args is at slot 0
        localSlotCounter = 1;
        ST mainBlockST = visit(ctx.mainBlock());
        programST.add("mainBlock", mainBlockST);

        return programST;
    }

    @Override
    public ST visitMainBlock(MainBlockContext ctx) {
        return visitStatementList(ctx.statementList());
    }

    @Override
    public ST visitFunctionDecl(FunctionDeclContext ctx) {
        String funcName = ctx.ID().getText();
        Type returnType = Type.valueOf(ctx.typeDecl().getText().toUpperCase());

        return generateMethod(funcName, returnType, ctx.paramList(), ctx.varDeclarationBlock(), ctx.statementList());
    }

    @Override
    public ST visitProcedureDecl(ProcedureDeclContext ctx) {
        String funcName = ctx.ID().getText();
        Type returnType = Type.VOID;

        return generateMethod(funcName, returnType, ctx.paramList(), ctx.varDeclarationBlock(), ctx.statementList());
    }

    @Override
    public ST visitStatementList(StatementListContext ctx) {
        ST statementListST = stGroup.getInstanceOf("statementList");
        for (StatementContext stmtCtx : ctx.statement()) {
            ST stmtST = visit(stmtCtx);

            if (stmtST == null) continue;

            statementListST.add("statements", stmtST);
        }
        // Links a statement list to its output block, for example the statements inside begin and end.
        templateObserver.accept(ctx, statementListST);
        return statementListST;
    }

    // Statements

    @Override
    public ST visitCompoundStatement(CompoundStatementContext ctx) {
        return visitStatementList(ctx.statementList());
    }

    @Override
    public ST visitAssignment(AssignmentContext ctx) {
        String name = ctx.ID().getText();
        ST valueST = visit(ctx.expression());

        Type type = varTypes.get(name);
        Type exprType = retrieveType(ctx.expression());
        Integer index = currentLocals.get(name);

        // Apply cast if needed
        valueST = applyImplicitCast(valueST, type, exprType);

        ST storeST;

        if (index != null && index != -1) {
            // Local variable
            storeST = stGroup.getInstanceOf("storeLocal");
            storeST.add("index", index);
            storeST.add("typePrefix", getTypePrefix(type));
        } else {
            // Global variable
            storeST = stGroup.getInstanceOf("storeGlobal");
            storeST.add("className", className);
            storeST.add("name", name);
            storeST.add("descriptor", getDescriptor(type));
        }

        // Links the assignment target to its store instruction, for example x to istore 1.
        templateObserver.accept(ctx.ID(), storeST);
        ST assignmentST = stGroup.getInstanceOf("assignment");
        assignmentST.add("value", valueST);
        assignmentST.add("storeInstruction", storeST);

        return assignmentST;
    }

    private ST applyImplicitCast(ST valueST, Type targetType, Type sourceType) {
        if (targetType == Type.DOUBLE && sourceType == Type.INTEGER) {
            ST castST = stGroup.getInstanceOf("castExpression");
            castST.add("value", valueST);
            castST.add("typeCast", "i2d");
            return castST;
        }
        return valueST;
    }

    @Override
    public ST visitWritelnStatement(WritelnStatementContext ctx) {
        ST writelnST = stGroup.getInstanceOf("writeln");

        ExpressionContext exprCtx = ctx.expression();
        ST argST = visit(exprCtx);
        Type type = retrieveType(exprCtx);

        String descriptor = switch (type) {
            case INTEGER -> "I";
            case DOUBLE -> "D";
            case BOOLEAN -> "Z";
            case STRING -> "Ljava/lang/String;";
            default -> "Ljava/lang/String;"; // Fallback
        };

        writelnST.add("descriptor", descriptor);
        writelnST.add("args", argST);

        return writelnST;
    }

    @Override
    public ST visitIfStatement(IfStatementContext ctx) {
        ST ifStmtST = stGroup.getInstanceOf("ifStmt");
        ifStmtST.add("condition", visit(ctx.expression()));
        ifStmtST.add("thenBlock", visit(ctx.statement(0)));
        if (ctx.ELSE() != null) {
            ifStmtST.add("elseBlock", visit(ctx.statement(1)));
        }
        ifStmtST.add("labelElse", getNewLabel());
        ifStmtST.add("labelEnd", getNewLabel());
        return ifStmtST;
    }

    @Override
    public ST visitWhileStatement(WhileStatementContext ctx) {
        ST st = stGroup.getInstanceOf("whileStmt");
        st.add("condition", visit(ctx.expression()));
        st.add("body", visit(ctx.statement()));
        st.add("labelStart", getNewLabel());
        st.add("labelEnd", getNewLabel());
        return st;
    }

    // Expressions

    @Override
    public ST visitLiteralExpr(LiteralExprContext ctx) {
        String val = ctx.getText();
        String opcode = "ldc";

        if (ctx.literal().TRUE() != null) {
            val = "1";
        } else if (ctx.literal().FALSE() != null) {
            val = "0";
        } else if (val.startsWith("'") && val.endsWith("'")) {
            val = "\"" + val.substring(1, val.length() - 1) + "\"";
        } else if (ctx.literal().DOUBLE_LIT() != null) {
            opcode = "ldc2_w";
        }

        ST st = stGroup.getInstanceOf("constant");
        st.add("value", val);
        st.add("opcode", opcode);

        return st;
    }

    @Override
    public ST visitIdentifierExpr(IdentifierExprContext ctx) {
        String name = ctx.ID().getText();
        Integer index = currentLocals.get(name);
        Type type = varTypes.get(name);

        ST load;
        if (index != null && index != -1) {
            load = stGroup.getInstanceOf("loadLocal");
            load.add("index", index);
            load.add("typePrefix", getTypePrefix(type));
        } else {
            load = stGroup.getInstanceOf("loadGlobal");
            load.add("className", className);
            load.add("name", name);
            load.add("descriptor", getDescriptor(type));
        }
        return load;
    }

    @Override
    public ST visitAdditiveExpr(AdditiveExprContext ctx) {
        return generateBinaryOp(ctx.expression(0), ctx.expression(1), ctx.getToken(ctx.op.getType(), 0));
    }

    @Override
    public ST visitMultiplicativeExpr(MultiplicativeExprContext ctx) {
        return generateBinaryOp(ctx.expression(0), ctx.expression(1), ctx.getToken(ctx.op.getType(), 0));
    }

    @Override
    public ST visitRelationalExpr(RelationalExprContext ctx) {
        ST leftST = visit(ctx.expression(0));
        ST rightST = visit(ctx.expression(1));

        Type leftType = retrieveType(ctx.expression(0));
        Type rightType = retrieveType(ctx.expression(1));
        String opSymbol = ctx.relOp().getText();

        String prepareOpcode;
        String branchOpcode;

        boolean isDoubleComparison = (leftType == Type.DOUBLE || rightType == Type.DOUBLE);
        if (leftType == Type.STRING || rightType == Type.STRING) {
            isDoubleComparison = false;
        }

        if (isDoubleComparison) {
            if (leftType == Type.INTEGER) {
                ST castST = stGroup.getInstanceOf("castExpression");
                castST.add("value", leftST);
                castST.add("typeCast", "i2d");
                leftST = castST;
            }
            if (rightType == Type.INTEGER) {
                ST castST = stGroup.getInstanceOf("castExpression");
                castST.add("value", rightST);
                castST.add("typeCast", "i2d");
                rightST = castST;
            }

            // Double comparison pushes -1, 0, or 1 onto the stack
            prepareOpcode = "dcmpg";
            branchOpcode = switch (opSymbol) {
                case "=" -> "ifeq";
                case "<>" -> "ifne";
                case "<" -> "iflt";
                case ">" -> "ifgt";
                case "<=" -> "ifle";
                case ">=" -> "ifge";
                default -> "ifeq";
            };

        } else if (leftType == Type.STRING) {
            prepareOpcode = "invokevirtual java/lang/String/equals(Ljava/lang/Object;)Z";
            branchOpcode = switch (opSymbol) {
                case "=" -> "ifne";
                case "<>" -> "ifeq";
                default -> "ifne";
            };

        } else {
            prepareOpcode = null;
            branchOpcode = switch (opSymbol) {
                case "=" -> "if_icmpeq";
                case "<>" -> "if_icmpne";
                case "<" -> "if_icmplt";
                case ">" -> "if_icmpgt";
                case "<=" -> "if_icmple";
                case ">=" -> "if_icmpge";
                default -> "if_icmpeq";
            };
        }

        ST st = stGroup.getInstanceOf("comparison");
        st.add("left", leftST);
        st.add("right", rightST);
        st.add("prepareOpcode", prepareOpcode);
        st.add("branchOpcode", branchOpcode);
        st.add("labelTrue", getNewLabel());
        // Links a comparison operator to its template, for example > to the template containing if_icmpgt.
        templateObserver.accept(ctx.relOp(), st);
        st.add("labelEnd", getNewLabel());

        return st;
    }

    @Override
    public ST visitParenthesesExpr(ParenthesesExprContext ctx) {
        return visit(ctx.expression());
    }

    private ST generateMethodCall(String funcName, ArgListContext argListCtx) {
        List<ST> argsST = new ArrayList<>();
        List<Type> paramTypes = globalScope.resolveParameters(funcName);

        if (argListCtx != null) {
            for (int i = 0; i < argListCtx.expression().size(); i++) {
                ExpressionContext expr = argListCtx.expression(i);
                ST argExprST = visit(expr);

                Type argType = retrieveType(expr);
                Type paramType = paramTypes.get(i);

                if (paramType == Type.DOUBLE && argType == Type.INTEGER) {
                    ST castST = stGroup.getInstanceOf("castExpression");
                    castST.add("value", argExprST);
                    castST.add("typeCast", "i2d");
                    argExprST = castST;
                }
                argsST.add(argExprST);
            }
        }

        Type returnType = globalScope.resolve(funcName);

        List<String> paramDescriptors = new ArrayList<>();
        for (Type t : paramTypes) {
            paramDescriptors.add(getDescriptor(t));
        }

        ST callST = stGroup.getInstanceOf("callMethod");
        callST.add("className", className);
        callST.add("name", funcName);
        callST.add("paramDescriptors", paramDescriptors);
        callST.add("returnType", getDescriptor(returnType));
        callST.add("args", argsST);

        return callST;
    }

    @Override
    public ST visitFunctionCallExpr(FunctionCallExprContext ctx) {
        return generateMethodCall(ctx.ID().getText(), ctx.argList());
    }

    @Override
    public ST visitFunctionCall(FunctionCallContext ctx) {
        String funcName = ctx.ID().getText();
        ST callST = generateMethodCall(funcName, ctx.argList());

        Type returnType = globalScope.resolve(funcName);

        // Remove return value from stack when unused
        if (returnType != Type.VOID) {
            ST stmtList = stGroup.getInstanceOf("statementList");
            stmtList.add("statements", callST);

            String popOp = (returnType == Type.DOUBLE) ? "pop2" : "pop";

            ST popST = stGroup.getInstanceOf("binaryOp");
            popST.add("opcode", popOp);

            stmtList.add("statements", popST);
            return stmtList;
        }

        return callST;
    }

    @Override
    public ST visitUnaryExpr(UnaryExprContext ctx) {
        ST valueST = visit(ctx.expression());
        Type type = retrieveType(ctx.expression());
        String op = ctx.op.getText().toLowerCase();

        return switch (op) {
            case "+" -> valueST;
            case "-" -> {
                ST st = stGroup.getInstanceOf("unaryExpression");
                st.add("value", valueST);
                st.add("opcode", (type == Type.DOUBLE) ? "dneg" : "ineg");
                // Links unary minus to its template, for example integer -x to the instruction ineg.
                templateObserver.accept(ctx.getToken(ctx.op.getType(), 0), st);
                yield st;
            }
            case "not" -> {
                ST st = stGroup.getInstanceOf("booleanNot");
                st.add("value", valueST);
                // Links not to its template, for example not x to iconst_1 and ixor.
                templateObserver.accept(ctx.getToken(ctx.op.getType(), 0), st);
                yield st;
            }
            default -> null;
        };
    }

    // Private Helper Methods

    private ST generateMethod(
            String methodName,
            Type returnType,
            ParamListContext params,
            VarDeclarationBlockContext vars,
            StatementListContext stmts) {
        ST functionST = stGroup.getInstanceOf("functionDecl");
        functionST.add("name", methodName);

        // Save the current outer scope
        Map<String, Integer> oldLocals = new HashMap<>(currentLocals);
        Map<String, Type> oldVarTypes = new HashMap<>(varTypes);

        // Reset current locals to only include globals
        currentLocals.clear();
        oldLocals.forEach((k, v) -> {
            if (v == -1) currentLocals.put(k, v);
        });

        // Reset local slot counter
        localSlotCounter = 0;

        List<String> paramDescriptors = new ArrayList<>();

        // Process func params
        if (params != null) {
            for (ParamContext p : params.param()) {
                Type pType = Type.valueOf(p.typeDecl().getText().toUpperCase());
                String jvmDesc = getDescriptor(pType);

                // Map each id to a local variable slot
                for (var id : p.ID()) {
                    paramDescriptors.add(jvmDesc);
                    // Links a parameter to its method template, for example x: integer to descriptor I.
                    templateObserver.accept(id, functionST);
                    currentLocals.put(id.getText(), localSlotCounter);
                    varTypes.put(id.getText(), pType);

                    localSlotCounter += (pType == Type.DOUBLE) ? 2 : 1;
                }
            }
        }

        functionST.add("paramDescriptors", paramDescriptors);
        functionST.add("returnType", getDescriptor(returnType));

        // Return value semantics
        if (returnType != Type.VOID) {
            currentLocals.put(methodName, localSlotCounter);
            varTypes.put(methodName, returnType);
            localSlotCounter += (returnType == Type.DOUBLE) ? 2 : 1;
        }

        // Process local variable declarations
        if (vars != null) {
            for (VarDeclarationContext varCtx : vars.varDeclaration()) {
                Type type = Type.valueOf(varCtx.typeDecl().getText().toUpperCase());

                for (TerminalNode idNode : varCtx.ID()) {
                    String varName = idNode.getText();
                    currentLocals.put(varName, localSlotCounter);
                    varTypes.put(varName, type);
                    localSlotCounter += (type == Type.DOUBLE) ? 2 : 1;
                }
            }
        }

        // Generate Code for Method Body, visit gets ST Object with all instrucitons
        functionST.add("statements", visit(stmts));

        // Generate Return Instruction
        if (returnType == Type.VOID) {
            functionST.add("returnInstruction", "return");
        } else {
            ST loadRet = stGroup.getInstanceOf("loadLocal");
            loadRet.add(
                    "index",
                    currentLocals.get(
                            methodName)); // Load return value from its local slot from function name index value
            loadRet.add("typePrefix", getTypePrefix(returnType));

            ST retST = stGroup.getInstanceOf("returnValue");
            retST.add("loadInstruction", loadRet);
            retST.add("typePrefix", getTypePrefix(returnType));

            functionST.add("returnInstruction", retST);
        }

        // Restore scope
        currentLocals = oldLocals;
        varTypes = oldVarTypes;

        return functionST;
    }

    private ST generateBinaryOp(ExpressionContext leftCtx, ExpressionContext rightCtx, TerminalNode operator) {
        String op = operator.getText();
        ST leftST = visit(leftCtx);
        ST rightST = visit(rightCtx);

        Type leftType = retrieveType(leftCtx);
        Type rightType = retrieveType(rightCtx);

        boolean isDoubleOperation = (leftType == Type.DOUBLE || rightType == Type.DOUBLE);
        Type resultType = isDoubleOperation ? Type.DOUBLE : Type.INTEGER;

        if (op.equalsIgnoreCase("and") || op.equalsIgnoreCase("or")) {
            resultType = Type.INTEGER;
            isDoubleOperation = false;
        }

        if (isDoubleOperation) {
            if (leftType == Type.INTEGER) {
                ST castST = stGroup.getInstanceOf("castExpression");
                castST.add("value", leftST);
                castST.add("typeCast", "i2d");
                leftST = castST;
            }
            if (rightType == Type.INTEGER) {
                ST castST = stGroup.getInstanceOf("castExpression");
                castST.add("value", rightST);
                castST.add("typeCast", "i2d");
                rightST = castST;
            }
        }

        String finalOpcode = getOpCodeByOpAndType(op, resultType);

        ST binaryST = stGroup.getInstanceOf("binaryExpression");
        binaryST.add("left", leftST);
        binaryST.add("right", rightST);
        binaryST.add("opcode", finalOpcode);
        // Links the operator to this template so the renderer can find its instruction, for example + to iadd.
        templateObserver.accept(operator, binaryST);

        return binaryST;
    }

    private String getOpCodeByOpAndType(String op, Type resultType) {
        String opcodeSuffix = switch (op.toLowerCase()) {
            case "+" -> "add";
            case "-" -> "sub";
            case "*" -> "mul";
            case "/" -> "div";
            case "mod" -> "rem";
            case "and" -> "and";
            case "or" -> "or";
            default -> "add";
        };

        return getTypePrefix(resultType) + opcodeSuffix;
    }

    private Type retrieveType(ExpressionContext ctx) {
        Type t = nodeTypes.get(ctx);

        if (t != null) {
            return t;
        }

        System.err.println("Warnung: Kein Typ für Ausdruck gefunden: " + ctx.getText());
        return Type.ERROR;
    }

    private String getNewLabel() {
        return "L" + (labelCounter++);
    }

    private String getDescriptor(Type t) {
        return switch (t) {
            case INTEGER -> "I";
            case DOUBLE -> "D";
            case BOOLEAN -> "Z";
            case STRING -> "Ljava/lang/String;";
            case VOID -> "V";
            default -> "V";
        };
    }

    private String getTypePrefix(Type t) {
        return switch (t) {
            case INTEGER, BOOLEAN -> "i";
            case DOUBLE -> "d";
            case STRING -> "a";
            default -> "";
        };
    }
}
