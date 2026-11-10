package dev.yazzin.backend.domain.model.shared.trace.representation.content;

import dev.yazzin.backend.domain.model.shared.trace.fragment.FragmentId;
import java.util.List;
import lombok.NonNull;

public record FragmentTextMapping(
        @NonNull FragmentId fragmentId, @NonNull List<TextRange> ranges) {
    public FragmentTextMapping {
        ranges = List.copyOf(ranges);
    }
}
