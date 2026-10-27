package dev.yazzin.backend.domain.model.trace.representation.content;

import java.util.List;
import lombok.NonNull;

public record TextContent(@NonNull String text, @NonNull List<FragmentTextMapping> fragmentMappings)
        implements RepresentationContent {
    public TextContent {
        fragmentMappings = List.copyOf(fragmentMappings);
    }
}
