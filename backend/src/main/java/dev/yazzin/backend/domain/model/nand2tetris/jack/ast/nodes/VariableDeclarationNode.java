package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.VariableSymbol;
import lombok.NonNull;

/** A class, parameter or local declaration shares its symbol with every use. */
public record VariableDeclarationNode(@NonNull VariableSymbol variableSymbol) implements AstNode {}
