package dev.yazzin.backend.shared.domain.model.trace.representation.content;

import lombok.NonNull;

/** Holds the root of a tree representation. */
public record TreeContent(@NonNull TreeNode root) implements RepresentationContent {}
