package dev.yazzin.backend.pascal.domain.compiler.stups;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

public class LivenessTest {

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

    @Test
    public void testParallelLiveness() {
        executeLivenessMain("test11_liveness_parallel.pas", 2);
    }

    @Test
    public void testReuseLiveness() {
        executeLivenessMain("test12_liveness_reuse.pas", 1);
    }

    @Test
    public void testWhileLiveness() {
        executeLivenessMain("test13_liveness_while.pas", 2);
    }

    @Test
    public void testIfComplexLiveness() {
        executeLivenessMain("test14_liveness_if_complex.pas", 3);
    }

    @Test
    public void testComplexNestedLiveness() {
        executeLivenessMain("test15_liveness_complex_nested.pas", 5);
    }

    private void executeLivenessMain(String fileName, int expectedRegisters) {
        outContent.reset();

        String fullPath = RESOURCE_PATH + fileName.substring(0, fileName.lastIndexOf('.')) + "/" + fileName;

        String[] args = {"-liveness", fullPath};
        Main.main(args);

        assertThat(outContent.toString().trim())
                .as("Fehler bei Analyse von " + fileName)
                .isEqualTo("Registers: " + expectedRegisters);
    }
}
