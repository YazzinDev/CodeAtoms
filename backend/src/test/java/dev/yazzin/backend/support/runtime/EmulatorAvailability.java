package dev.yazzin.backend.support.runtime;

import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.util.Optional;
import org.junit.jupiter.api.extension.BeforeEachCallback;
import org.junit.jupiter.api.extension.ExtensionContext;

/** Reports tagged emulator tests as skipped when their external installation is unavailable. */
public final class EmulatorAvailability implements BeforeEachCallback {
    /** Checks the installation before each test invocation and skips tagged tests when required files are missing. */
    @Override
    public void beforeEach(ExtensionContext context) {
        // JUnit supplies the class and method tags. Tests without a runtime tag need no emulator installation.
        boolean vmEmulator = context.getTags().contains("vm-runtime");
        if (!vmEmulator && !context.getTags().contains("hack-runtime")) {
            return;
        }
        // EmulatorTools checks NAND2TETRIS_TOOLS, the directory and the required bin/lib JAR files.
        // VM tests also require the builtInVMCode class files. CPU tests only require the JARs.
        // This checks file presence only. Compilation errors and emulator failures still fail the run.
        Optional<String> unavailableReason =
                EmulatorTools.unavailableReason(EmulatorTools.configuredToolsPath(), vmEmulator);
        if (unavailableReason.isPresent()) {
            String skipMessage = (vmEmulator ? "VM" : "CPU") + " emulator test skipped: " + unavailableReason.get()
                    + ". Run make backend-test NAND2TETRIS_TOOLS=\"<tools directory>\" to enable it.";
            // Gradle shows this reason through showStandardStreams in the runtime test tasks.
            System.out.println(skipMessage);
            // A failed JUnit assumption marks this invocation as skipped before its test body runs.
            assumeTrue(false, skipMessage);
        }
    }
}
