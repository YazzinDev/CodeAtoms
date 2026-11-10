package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import dev.yazzin.backend.domain.model.nand2tetris.jack.ast.types.Operator;
import lombok.NonNull;

/** An explicit operation used by subsequent code generation. */
public record OperatorNode(@NonNull Operator operator) implements AstNode {}
