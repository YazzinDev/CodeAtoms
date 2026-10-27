package dev.yazzin.backend.domain.model.compiler.ast.nodes;

import dev.yazzin.backend.domain.model.compiler.symbol.VariableSymbol;
import java.util.Optional;
import lombok.NonNull;

/** A variable or array-element write retains its declaration and optional index expression. */
public record AssignmentTargetNode(
        @NonNull VariableSymbol variableSymbol, @NonNull Optional<ExpressionNode> arrayIndex) implements AstNode {}
