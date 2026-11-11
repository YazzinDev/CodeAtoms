package dev.yazzin.backend.pascal.domain.compiler.stups.liveness;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser.*;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParserBaseVisitor;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.antlr.v4.runtime.tree.ParseTree;

public class LivenessAnalyzer extends PascalParserBaseVisitor<LivenessInfo> {

    private int globalMaxRegistersUsed = 0;

    private Set<String> currentLive = new HashSet<>();

    public LivenessAnalyzer() {}

    public int getMinRegisters() {
        return globalMaxRegistersUsed;
    }

    public void analyze(ParseTree tree) {
        visit(tree);
    }

    // Combine the use and define sets
    @Override
    protected LivenessInfo aggregateResult(LivenessInfo aggregate, LivenessInfo nextResult) {
        if (aggregate == null) {
            return nextResult;
        }
        return aggregate.combine(nextResult);
    }

    @Override
    public LivenessInfo visitFunctionDeclaration(FunctionDeclarationContext ctx) {
        Set<String> backup = new HashSet<>(currentLive);
        currentLive = new HashSet<>();
        if (ctx.functionDecl() != null) {
            visit(ctx.functionDecl().statementList());
        } else {
            visit(ctx.procedureDecl().statementList());
        }
        currentLive = backup;
        return new LivenessInfo(null, null);
    }

    @Override
    public LivenessInfo visitStatementList(StatementListContext ctx) {
        int maxRegisters = 0;

        List<StatementContext> statements = ctx.statement();

        // Bottom Up Traversal
        for (int i = statements.size() - 1; i >= 0; i--) {
            StatementContext stmt = statements.get(i);

            LivenessInfo info = visit(stmt);

            // Remove all defined and add all used
            currentLive.removeAll(info.def);
            currentLive.addAll(info.use);

            maxRegisters = Math.max(maxRegisters, currentLive.size());
        }

        globalMaxRegistersUsed = Math.max(globalMaxRegistersUsed, maxRegisters);

        return new LivenessInfo(currentLive, new HashSet<>());
    }

    // Get the use and defines of assignment
    @Override
    public LivenessInfo visitAssignment(AssignmentContext ctx) {
        return new LivenessInfo(visit(ctx.expression()).use, Set.of(ctx.ID().getText()));
    }

    @Override
    public LivenessInfo visitIfStatement(IfStatementContext ctx) {
        Set<String> outSet = new HashSet<>(currentLive);

        LivenessInfo thenInfo = visit(ctx.statement(0));

        Set<String> thenLive = new HashSet<>(outSet);
        thenLive.removeAll(thenInfo.def);
        thenLive.addAll(thenInfo.use);

        Set<String> elseLive = new HashSet<>(outSet);
        if (ctx.statement().size() > 1) {
            LivenessInfo elseInfo = visit(ctx.statement(1));
            elseLive.removeAll(elseInfo.def);
            elseLive.addAll(elseInfo.use);
        }

        currentLive = new HashSet<>(thenLive);
        currentLive.addAll(elseLive);

        LivenessInfo exprInfo = visit(ctx.expression());
        currentLive.addAll(exprInfo.use);

        return new LivenessInfo();
    }

    @Override
    public LivenessInfo visitWhileStatement(WhileStatementContext ctx) {
        // Define OutSet for variables live after loop
        Set<String> outSet = new HashSet<>(currentLive);

        // Fixpoint: Iterate until no changes in live variables
        boolean changed = false;
        do {
            // Old state of set of live variables
            Set<String> oldLive = new HashSet<>(currentLive);

            // Visit while body first
            LivenessInfo bodyInfo = visit(ctx.statement());
            currentLive.removeAll(bodyInfo.def);
            currentLive.addAll(bodyInfo.use);

            // Both variables, outSet and required variables within body must be live
            currentLive.addAll(outSet);

            // Variables in condition expression is always live
            LivenessInfo exprInfo = visit(ctx.expression());
            currentLive.addAll(exprInfo.use);

            // If something changed, reiterate
            changed = !oldLive.equals(currentLive);
        } while (changed);

        return new LivenessInfo();
    }

    // Get the ID and return it as a use
    @Override
    public LivenessInfo visitIdentifierExpr(IdentifierExprContext ctx) {
        return new LivenessInfo(Set.of(ctx.ID().getText()), null);
    }

    // On a literal we dont have any use or defs
    @Override
    public LivenessInfo visitLiteralExpr(LiteralExprContext ctx) {
        return new LivenessInfo();
    }

    @Override
    protected LivenessInfo defaultResult() {
        return new LivenessInfo();
    }
}
