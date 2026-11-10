package dev.yazzin.backend.domain.model.trace.representation.content;

import java.util.List;
import java.util.Optional;
import lombok.NonNull;

public record TextContent(
        @NonNull String text,
        @NonNull List<FragmentTextMapping> fragmentMappings,
        @NonNull Optional<String> syntax) implements RepresentationContent {
    public TextContent {
        fragmentMappings = List.copyOf(fragmentMappings);
    }
}
