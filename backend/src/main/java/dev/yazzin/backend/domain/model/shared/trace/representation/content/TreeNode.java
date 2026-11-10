package dev.yazzin.backend.domain.model.shared.trace.representation.content;

import dev.yazzin.backend.domain.model.shared.trace.fragment.FragmentId;
import java.util.List;
import lombok.NonNull;

public record TreeNode(
        @NonNull FragmentId fragmentId,
        @NonNull String label,
        @NonNull List<TreeNode> children) {
    public TreeNode {
        if (label.isBlank()) {
            throw new IllegalArgumentException("label must not be blank");
        }
        children = List.copyOf(children);
    }
}
