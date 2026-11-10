package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.VariableSymbol;
import lombok.NonNull;

/** A read carries the same symbol as its variable declaration. */
public record VariableReferenceNode(@NonNull VariableSymbol variableSymbol) implements ExpressionNode {}
