package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import lombok.NonNull;

/** A class, parameter or local declaration shares its symbol with every use. */
public record VariableDeclarationNode(@NonNull VariableSymbol variableSymbol) implements AstNode {}
