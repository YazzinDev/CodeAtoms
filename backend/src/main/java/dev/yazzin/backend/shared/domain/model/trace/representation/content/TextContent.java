package dev.yazzin.backend.shared.domain.model.trace.representation.content;

import java.util.List;
import java.util.Optional;
import lombok.NonNull;

public record TextContent(
        @NonNull String text,
        @NonNull List<FragmentTextMapping> fragmentTextMappings,
        @NonNull List<FragmentLineNumberMapping> lineNumberMappings,
        @NonNull Optional<String> syntax)
        implements RepresentationContent {
    public TextContent {
        fragmentTextMappings = List.copyOf(fragmentTextMappings);
        lineNumberMappings = List.copyOf(lineNumberMappings);
    }
}
