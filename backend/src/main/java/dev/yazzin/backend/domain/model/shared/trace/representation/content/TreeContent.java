package dev.yazzin.backend.domain.model.shared.trace.representation.content;

import java.util.List;
import lombok.NonNull;

public record TreeContent(@NonNull List<TreeNode> roots) implements RepresentationContent {
    public TreeContent {
        roots = List.copyOf(roots);
    }
}
