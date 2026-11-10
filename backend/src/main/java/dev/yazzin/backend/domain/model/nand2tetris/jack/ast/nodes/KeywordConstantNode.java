package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import dev.yazzin.backend.domain.model.nand2tetris.jack.ast.types.KeywordConstant;
import lombok.NonNull;

/** Retains the language constant for later VM translation. */
public record KeywordConstantNode(@NonNull KeywordConstant constant) implements ExpressionNode {}
