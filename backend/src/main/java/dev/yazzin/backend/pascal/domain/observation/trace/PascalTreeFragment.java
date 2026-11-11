package dev.yazzin.backend.pascal.domain.observation.trace;

import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import lombok.NonNull;
import org.antlr.v4.runtime.tree.ParseTree;

/** Keeps a parser node's identity paired with its fragment for parse-tree projection. */
public record PascalTreeFragment(
        @NonNull ParseTree node, @NonNull Fragment fragment) {}
