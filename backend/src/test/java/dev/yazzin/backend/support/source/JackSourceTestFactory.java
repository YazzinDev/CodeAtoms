package dev.yazzin.backend.support.source;

import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/** Shared Jack inputs for analysis, VM compilation and HTTP tests. */
public final class JackSourceTestFactory {
    public static final String SOURCE_FILE_NAME = "Main.jack";

    private JackSourceTestFactory() {}

    /** Exercises local assignment and integer addition in the compiler reference program. */
    public static String assignment() {
        return readSource("/jack-programs/assignment/Main.jack", SOURCE_FILE_NAME)
                .sourceCode();
    }

    /** Exercises comma declarations, nested parentheses, unary minus and multiple functions. */
    public static String supportedExpressions() {
        return readSource("/jack-programs/expressions/Main.jack", SOURCE_FILE_NAME)
                .sourceCode();
    }

    /**
     * A qualified function call connects two documents while keeping their source positions local.
     */
    public static List<SourceDocument> twoClassProgram() {
        return List.of(
                readSource("/jack-programs/cross-class-call/Main.jack", SOURCE_FILE_NAME),
                readSource("/jack-programs/cross-class-call/Helper.jack", "Helper.jack"));
    }

    /** Loads unchanged official program files so AST and VM tests use the same pinned sources. */
    public static List<SourceDocument> officialProgram(String program, String... sourceFileNames) {
        return Arrays.stream(sourceFileNames)
                .map(fileName -> readSource("/nand2tetris-project11/" + program + "/" + fileName, fileName))
                .toList();
    }

    /** Loads focused VM-generation programs without duplicating their Jack source in test classes. */
    public static SourceDocument vmProgram(String sourceFileName) {
        return readSource("/jack-to-vm/" + sourceFileName, sourceFileName);
    }

    /** Preserves source contents and notices while reporting missing test resources directly. */
    private static SourceDocument readSource(String resource, String fileName) {
        try (InputStream input = JackSourceTestFactory.class.getResourceAsStream(resource)) {
            return new SourceDocument(
                    fileName,
                    new String(
                            Objects.requireNonNull(input, "Missing fixture " + resource)
                                    .readAllBytes(),
                            StandardCharsets.UTF_8));
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    /** Wraps the statement under test in a function so grammar setup is shared across error cases. */
    public static String functionWithBody(String body) {
        return "class Main { function void main() { " + body + " } }";
    }
}
