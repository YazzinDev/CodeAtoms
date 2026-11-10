package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import lombok.NonNull;

/** A call whose return value is discarded by the surrounding statement. */
public record DoStatementNode(@NonNull SubroutineCallNode call) implements StatementNode {}
