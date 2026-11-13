package dev.yazzin.backend.nand2tetris.infrastructure.mapping;

import static org.junit.jupiter.api.Assumptions.assumeTrue;

/** Checks whether the optional local VM-to-Hack mappings are available to tests. */
public final class LocalVmHackMappingAssumptions {
    public static final String RESOURCE_PATH = "/local-mappings/vm-hack-mappings.json";

    private LocalVmHackMappingAssumptions() {}

    /** Returns whether the local mapping file is present on the test classpath. */
    public static boolean localMappingsAvailable() {
        return LocalVmHackMappingAssumptions.class.getResource(RESOURCE_PATH) != null;
    }

    /** Skips the calling test when the local mapping file is not present. */
    public static void assumeLocalMappingsAvailable() {
        assumeTrue(localMappingsAvailable(), "Optional local VM-to-Hack mapping solutions are unavailable");
    }
}
