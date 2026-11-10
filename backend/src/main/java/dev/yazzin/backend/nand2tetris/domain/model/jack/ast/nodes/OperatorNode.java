package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.types.Operator;
import lombok.NonNull;

/** An explicit operation used by subsequent code generation. */
public record OperatorNode(@NonNull Operator operator) implements AstNode {}
