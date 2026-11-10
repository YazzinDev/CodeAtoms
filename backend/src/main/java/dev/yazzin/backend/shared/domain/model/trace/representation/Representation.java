package dev.yazzin.backend.shared.domain.model.trace.representation;

import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.RepresentationContent;
import java.util.List;
import lombok.NonNull;

public record Representation(
        @NonNull RepresentationId id,
        @NonNull String displayName,
        @NonNull RepresentationContent content,
        @NonNull List<Fragment> fragments,
        @NonNull List<String> sources) {
    public Representation {
        if (displayName.isBlank()) {
            throw new IllegalArgumentException("displayName must not be blank");
        }
        fragments = List.copyOf(fragments);
        sources = List.copyOf(sources);
        if (sources.stream().anyMatch(String::isBlank)
                || sources.stream().distinct().count() != sources.size()) {
            throw new IllegalArgumentException("sources must contain distinct nonblank names");
        }
    }

    /** Assigns the sources whose tabs show this representation. */
    public Representation withSources(List<String> sources) {
        return new Representation(id, displayName, content, fragments, sources);
    }
}
