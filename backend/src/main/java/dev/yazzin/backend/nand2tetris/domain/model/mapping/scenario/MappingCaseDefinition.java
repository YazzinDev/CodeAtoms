package dev.yazzin.backend.nand2tetris.domain.model.mapping.scenario;

import java.util.List;
import lombok.NonNull;

/** Keeps the named RAM setup and expectations for one fixed mapping scenario together. */
public record MappingCaseDefinition(
        @NonNull String name, @NonNull List<MappingRamCell> ramCells) {
    /** Protects the stored cell definitions from changes after loading. */
    public MappingCaseDefinition {
        ramCells = List.copyOf(ramCells);
    }
}
