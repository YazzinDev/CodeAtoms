package dev.yazzin.backend.shared.domain.model.trace.representation;

import lombok.NonNull;

public record RepresentationId(@NonNull String value) {
    public RepresentationId {
        if (value.isBlank()) {
            throw new IllegalArgumentException("value must not be blank");
        }
    }
}
