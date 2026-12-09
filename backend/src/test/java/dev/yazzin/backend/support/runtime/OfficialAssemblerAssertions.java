package dev.yazzin.backend.support.runtime;

import static org.assertj.core.api.Assertions.assertThat;

import Hack.Assembler.HackAssembler;
import Hack.Assembler.HackAssemblerTranslator;
import Hack.Translators.HackTranslatorException;
import Hack.Utilities.Definitions;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public final class OfficialAssemblerAssertions {
    private OfficialAssemblerAssertions() {}

    /** Compares every emitted word at its ROM address. Only line endings may differ. */
    public static void assertMatchesOfficialAssembler(Path directory, String assembly, String binary)
            throws IOException, HackTranslatorException {
        Path source = Files.writeString(directory.resolve("Program.asm"), assembly);
        new HackAssembler(source.toString(), Definitions.ROM_SIZE, HackAssemblerTranslator.NOP, true);

        // The saved file contains exactly the emitted words, without unused ROM cells.
        List<String> expected = Files.readAllLines(directory.resolve("Program.hack"));
        List<String> actual = binary.lines().toList();
        assertThat(actual.size()).as("Number of machine words").isEqualTo(expected.size());
        for (int address = 0; address < expected.size(); address++) {
            assertThat(actual.get(address)).as("ROM[%d]", address).isEqualTo(expected.get(address));
        }
    }
}
