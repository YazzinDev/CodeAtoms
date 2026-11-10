package dev.yazzin.backend.shared.domain.model.trace.representation.content;

import java.util.List;
import lombok.NonNull;

public record TreeContent(@NonNull List<TreeNode> roots) implements RepresentationContent {
    public TreeContent {
        roots = List.copyOf(roots);
    }
}
