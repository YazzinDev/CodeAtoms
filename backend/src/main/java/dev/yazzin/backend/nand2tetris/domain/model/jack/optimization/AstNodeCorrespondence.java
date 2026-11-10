package dev.yazzin.backend.nand2tetris.domain.model.jack.optimization;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import lombok.NonNull;

/** Connects an unchanged node or rebuilt ancestor across two AST states without trace fragment IDs. */
public record AstNodeCorrespondence(
        @NonNull AstNode originalNode, @NonNull AstNode resultingNode) {}
