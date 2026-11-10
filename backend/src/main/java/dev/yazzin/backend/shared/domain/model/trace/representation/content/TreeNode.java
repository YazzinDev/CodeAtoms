package dev.yazzin.backend.shared.domain.model.trace.representation.content;

import dev.yazzin.backend.shared.domain.model.trace.fragment.FragmentId;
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
