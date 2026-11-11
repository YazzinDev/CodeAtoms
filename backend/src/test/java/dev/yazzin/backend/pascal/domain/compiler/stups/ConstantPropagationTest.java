package dev.yazzin.backend.pascal.domain.compiler.stups;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

public class ConstantPropagationTest {

    private final ByteArrayOutputStream outContent = new ByteArrayOutputStream();
    private final PrintStream originalOut = System.out;
    private static final String RESOURCE_PATH = "src/test/resources/pascal/stups/";

    @BeforeEach
    public void setUp() {
        System.setOut(new PrintStream(outContent));
    }

    @AfterEach
    public void tearDown() {
        System.setOut(originalOut);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "test50_const_simple",
                "test51_const_if_same",
                "test52_const_if_diff",
                "test53_const_while",
                "test54_const_params",
                "test55_const_complex_full"
            })
    void testConstantPropagation(String fileNameBase) throws IOException {
        outContent.reset();

        String pascalFile = RESOURCE_PATH + fileNameBase + "/" + fileNameBase + ".pas";
        String expectedOutputFile = fileNameBase + ".txt";

        String expectedOutput = readFile(expectedOutputFile);

        String[] args = {"-constants", pascalFile};
        Main.main(args);

        assertThat(outContent.toString().trim())
                .as("Fehler bei Constant Propagation für Datei: " + fileNameBase)
                .isEqualToNormalizingNewlines(expectedOutput.trim());
    }

    private String readFile(String filename) throws IOException {
        Path path = Path.of(RESOURCE_PATH, filename.substring(0, filename.lastIndexOf('.')), filename);
        return Files.readString(path);
    }
}
