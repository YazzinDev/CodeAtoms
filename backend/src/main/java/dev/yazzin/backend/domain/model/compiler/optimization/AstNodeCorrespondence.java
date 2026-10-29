package dev.yazzin.backend.domain.model.compiler.optimization;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.AstNode;
import lombok.NonNull;

/** Connects an unchanged node or rebuilt ancestor across two AST states without trace fragment IDs. */
public record AstNodeCorrespondence(
        @NonNull AstNode originalNode, @NonNull AstNode resultingNode) {}
