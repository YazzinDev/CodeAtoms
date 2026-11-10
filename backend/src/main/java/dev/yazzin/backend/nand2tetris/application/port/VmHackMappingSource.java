package dev.yazzin.backend.nand2tetris.application.port;

import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import java.util.List;

/** Supplies mapping data without exposing resource access to the compiler. */
public interface VmHackMappingSource {
    /** Reads the current defaults once for the requested compilation. */
    List<VmHackMapping> loadMappings();
}
