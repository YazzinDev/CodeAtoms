package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

/** Identifies one point in a subroutine's control flow and the variables read or assigned there. */
public final class ControlFlowPoint {
    private final ControlFlowPointKind kind;
    private final StatementNode statement;

    ControlFlowPoint(ControlFlowPointKind kind, StatementNode statement) {
        this.kind = kind;
        this.statement = statement;
    }

    /** Returns the point's role. */
    public ControlFlowPointKind kind() {
        return kind;
    }

    /** Returns the associated AST statement. */
    public Optional<StatementNode> statement() {
        return Optional.ofNullable(statement);
    }

    /** Returns the variable overwritten here. An array write changes an element instead. */
    public Optional<VariableSymbol> assignedVariable() {
        if (statement instanceof LetStatementNode assignment
                && assignment.target().arrayIndex().isEmpty()) {
            return Optional.of(assignment.target().variableSymbol());
        }
        return Optional.empty();
    }

    /** Returns variables read at this point. Branch and loop bodies have their own points. */
    public Set<VariableSymbol> readVariables() {
        if (statement == null) {
            return Set.of();
        }
        AstNode expressionOrStatement = switch (statement) {
            case IfStatementNode conditional -> conditional.condition();
            case WhileStatementNode loop -> loop.condition();
            default -> statement;
        };
        Set<VariableSymbol> readVariables = new HashSet<>();
        collectVariableReads(expressionOrStatement, readVariables);
        return readVariables;
    }

    /** Collects reads in expressions, including the base address of an indexed assignment. */
    private void collectVariableReads(AstNode node, Set<VariableSymbol> readVariables) {
        switch (node) {
            case VariableReferenceNode reference -> readVariables.add(reference.variableSymbol());
            case ArrayAccessNode array -> readVariables.add(array.variableSymbol());
            case AssignmentTargetNode target
            when target.arrayIndex().isPresent() -> readVariables.add(target.variableSymbol());
            default -> {}
        }
        for (AstNode child : node.children()) {
            collectVariableReads(child, readVariables);
        }
    }
}
