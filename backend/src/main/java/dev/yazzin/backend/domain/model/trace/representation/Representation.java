package dev.yazzin.backend.domain.model.trace.representation;

import dev.yazzin.backend.domain.model.trace.fragment.Fragment;
import dev.yazzin.backend.domain.model.trace.representation.content.RepresentationContent;
import java.util.List;
import java.util.Optional;
import lombok.NonNull;

public record Representation(
        @NonNull RepresentationId id,
        @NonNull String stage,
        int sequenceNumber,
        @NonNull RepresentationContent content,
        @NonNull List<Fragment> fragments,
        @NonNull Optional<String> sourceFile) {
    public Representation {
        if (stage.isBlank()) {
            throw new IllegalArgumentException("stage must not be blank");
        }
        if (sequenceNumber < 0) {
            throw new IllegalArgumentException("sequenceNumber must not be negative");
        }
        fragments = List.copyOf(fragments);
        if (sourceFile.isPresent() && sourceFile.orElseThrow().isBlank()) {
            throw new IllegalArgumentException("sourceFile must not be blank when present");
        }
    }
}
