package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.VariableSymbol;
import java.util.Optional;
import lombok.NonNull;

/** A variable or array-element write retains its declaration and optional index expression. */
public record AssignmentTargetNode(
        @NonNull VariableSymbol variableSymbol, @NonNull Optional<ExpressionNode> arrayIndex) implements AstNode {}
