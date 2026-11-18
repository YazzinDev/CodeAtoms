package dev.yazzin.backend.nand2tetris.domain.model.mapping;

import dev.yazzin.backend.nand2tetris.domain.model.hack.RenderedHackProgram;
import lombok.NonNull;

/** Pairs a Hack test program with the ROM address where its CPU test starts. */
public record PreparedMappingTestProgram(@NonNull RenderedHackProgram program, int entryProgramCounter) {}
