package dev.yazzin.backend.pascal.domain.compiler.stups.constprop;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParserBaseVisitor;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;

public class ConstantPropagationAnalyzer extends PascalParserBaseVisitor<Void> {

    private Map<String, AbstractValue> currentState = new HashMap<>();

    private final Map<Integer, String> lineOutput = new HashMap<>();

    private String currentFunctionName = null;

    public String getConstantPropagationString() {
        return lineOutput.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> entry.getKey() + ": " + entry.getValue())
                .collect(Collectors.joining("\n"));
    }

    @Override
    public Void visitMainBlock(PascalParser.MainBlockContext ctx) {
        currentState.clear();

        if (ctx.getParent() instanceof PascalParser.ProgramFileContext programFile) {
            if (programFile.varDeclarationBlock() != null) {
                for (var decl : programFile.varDeclarationBlock().varDeclaration()) {
                    for (var id : decl.ID()) {
                        currentState.put(id.getText(), new AbstractValue(AbstractValue.Type.UNDEF, null));
                    }
                }
            }
        }

        visit(ctx.statementList());
        return null;
    }

    @Override
    public Void visitFunctionDecl(PascalParser.FunctionDeclContext ctx) {
        currentFunctionName = ctx.ID().getText();
        analyzeRoutine(ctx.paramList(), ctx.varDeclarationBlock(), ctx.statementList());
        currentFunctionName = null;
        return null;
    }

    @Override
    public Void visitProcedureDecl(PascalParser.ProcedureDeclContext ctx) {
        analyzeRoutine(ctx.paramList(), ctx.varDeclarationBlock(), ctx.statementList());
        return null;
    }

    @Override
    public Void visitAssignment(PascalParser.AssignmentContext ctx) {
        String varName = ctx.ID().getText();

        ExpressionEvaluator exprEval = new ExpressionEvaluator(currentState);

        AbstractValue calculatedValue = exprEval.visit(ctx.expression());

        currentState.put(varName, calculatedValue);

        int line = ctx.getStart().getLine();

        saveLineInfo(line, currentState);

        return null;
    }

    private void saveLineInfo(int line, Map<String, AbstractValue> currentState) {
        String currentStateAsString = currentState.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .filter(entry -> entry.getValue().type != AbstractValue.Type.UNDEF)
                .filter(entry -> !entry.getKey().equals(currentFunctionName))
                .map(entry -> entry.getKey() + ":" + entry.getValue())
                .collect(Collectors.joining(", "));

        if (!currentStateAsString.isEmpty()) {
            lineOutput.put(line, currentStateAsString);
        }
    }

    @Override
    public Void visitIfStatement(PascalParser.IfStatementContext ctx) {
        saveLineInfo(ctx.getStart().getLine(), currentState);
        var startState = Map.copyOf(currentState);

        // Visit then
        visit(ctx.statement(0));
        var thenState = Map.copyOf(currentState);

        // Visit else
        currentState = new HashMap<>(startState);
        var elseState = currentState;
        if (ctx.statement(1) != null) {
            visit(ctx.statement(1));
            elseState = Map.copyOf(currentState);
        }

        // Merge States
        currentState = new HashMap<>(startState);
        for (Map.Entry<String, AbstractValue> entry : currentState.entrySet()) {
            currentState.put(
                    entry.getKey(), AbstractValue.merge(thenState.get(entry.getKey()), elseState.get(entry.getKey())));
        }

        return null;
    }

    @Override
    public Void visitWhileStatement(PascalParser.WhileStatementContext ctx) {

        var inState = new HashMap<>(currentState);

        boolean changed = false;
        do {
            // Backup before execution of statement
            var beforeState = new HashMap<>(currentState);
            // Save current line info, overwrite if already present
            saveLineInfo(ctx.getStart().getLine(), currentState);
            // Visit statement
            visit(ctx.statement());
            // After execution of statement
            var newState = new HashMap<>(currentState);

            // New Current State = inState MERGE newState
            currentState = new HashMap<>(inState);
            currentState.replaceAll((k, vIn) -> AbstractValue.merge(newState.get(k), vIn));

            // Did initial assumptions of values change?
            changed = !currentState.equals(beforeState);
        } while (changed);

        return null;
    }

    private void analyzeRoutine(
            PascalParser.ParamListContext params,
            PascalParser.VarDeclarationBlockContext vars,
            PascalParser.StatementListContext body) {

        currentState.clear();

        if (params != null) {
            for (var param : params.param()) {
                for (var id : param.ID()) {
                    currentState.put(id.getText(), AbstractValue.NAC);
                }
            }
        }

        if (vars != null) {
            for (var decl : vars.varDeclaration()) {
                for (var id : decl.ID()) {
                    currentState.put(id.getText(), new AbstractValue(AbstractValue.Type.UNDEF, null));
                }
            }
        }

        visit(body);
    }

    @Override
    public Void visitWritelnStatement(PascalParser.WritelnStatementContext ctx) {
        saveLineInfo(ctx.getStart().getLine(), currentState);
        return null;
    }

    @Override
    public Void visitFunctionCall(PascalParser.FunctionCallContext ctx) {
        saveLineInfo(ctx.getStart().getLine(), currentState);
        return null;
    }
}
