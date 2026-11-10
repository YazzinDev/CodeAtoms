package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import lombok.NonNull;

/** Reads an indexed element from the array held by the resolved variable. */
public record ArrayAccessNode(
        @NonNull VariableSymbol variableSymbol, @NonNull ExpressionNode indexExpression) implements ExpressionNode {}
