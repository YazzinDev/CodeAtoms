package dev.yazzin.backend.support.runtime;

/** Names the child entry point and its RAM response so test compilation needs no official emulator classes. */
final class EmulatorProcessProtocol {
    static final String MAIN_CLASS_NAME = EmulatorProcessProtocol.class.getPackageName() + ".EmulatorTestProcessMain";
    static final String OBSERVED_RAM_VALUES_PREFIX = "observedRamValues=";

    private EmulatorProcessProtocol() {}
}
