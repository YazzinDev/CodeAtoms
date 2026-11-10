package dev.yazzin.backend.application.port;

import dev.yazzin.backend.domain.model.nand2tetris.hack.VmHackMapping;
import java.util.List;

/** Supplies mapping data without exposing resource access to the compiler. */
public interface VmHackMappingSource {
    /** Reads the current defaults once for the requested compilation. */
    List<VmHackMapping> loadMappings();
}
