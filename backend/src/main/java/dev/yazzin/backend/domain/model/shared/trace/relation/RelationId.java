package dev.yazzin.backend.domain.model.shared.trace.relation;

import lombok.NonNull;

public record RelationId(@NonNull String value) {
    public RelationId {
        if (value.isBlank()) {
            throw new IllegalArgumentException("value must not be blank");
        }
    }
}
