package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import lombok.NonNull;

/** A read carries the same symbol as its variable declaration. */
public record VariableReferenceNode(@NonNull VariableSymbol variableSymbol) implements ExpressionNode {}
