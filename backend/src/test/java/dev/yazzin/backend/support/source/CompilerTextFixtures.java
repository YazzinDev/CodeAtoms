package dev.yazzin.backend.support.source;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/** Loads independent compiler text fixtures with checkout-independent line separators. */
public final class CompilerTextFixtures {
    private CompilerTextFixtures() {}

    /** Reads a classpath resource as UTF-8 and converts checkout CRLF separators to LF. */
    public static String readLfText(String resourcePath) {
        try (InputStream input = CompilerTextFixtures.class.getResourceAsStream(resourcePath)) {
            Objects.requireNonNull(input, "Missing compiler fixture: " + resourcePath);
            return new String(input.readAllBytes(), StandardCharsets.UTF_8).replace("\r\n", "\n");
        } catch (IOException exception) {
            throw new UncheckedIOException("Cannot read compiler fixture: " + resourcePath, exception);
        }
    }

    /** Reads expected VM commands, excluding the fixture file's final line separator. */
    public static String expectedVmText(String resourcePath) {
        String fixtureText = readLfText(resourcePath);
        return fixtureText.endsWith("\n") ? fixtureText.substring(0, fixtureText.length() - 1) : fixtureText;
    }

    /** Reads whitespace-separated RAM words for emulator output comparisons. */
    public static List<Integer> expectedRamValues(String resourcePath) {
        String expectedRamText = readLfText(resourcePath);
        return Arrays.stream(expectedRamText.strip().split("\\s+"))
                .map(Integer::parseInt)
                .toList();
    }
}
