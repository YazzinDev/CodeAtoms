package dev.yazzin.backend.domain.model.compiler.ast.nodes;

import dev.yazzin.backend.domain.model.compiler.symbol.VariableSymbol;
import lombok.NonNull;

/** A read carries the same symbol as its variable declaration. */
public record VariableReferenceNode(@NonNull VariableSymbol variableSymbol) implements ExpressionNode {}
