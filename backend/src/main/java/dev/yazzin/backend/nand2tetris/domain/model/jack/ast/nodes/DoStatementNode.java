package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import lombok.NonNull;

/** A call whose return value is discarded by the surrounding statement. */
public record DoStatementNode(@NonNull SubroutineCallNode call) implements StatementNode {}
