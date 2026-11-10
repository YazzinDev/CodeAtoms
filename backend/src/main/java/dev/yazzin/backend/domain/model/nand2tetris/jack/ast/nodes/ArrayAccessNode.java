package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.VariableSymbol;
import lombok.NonNull;

/** Reads an indexed element from the array held by the resolved variable. */
public record ArrayAccessNode(
        @NonNull VariableSymbol variableSymbol, @NonNull ExpressionNode indexExpression) implements ExpressionNode {}
