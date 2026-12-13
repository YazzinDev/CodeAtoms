package dev.yazzin.backend.support.source;

import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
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

    /** Loads a named JACK program with separate source files for compiler and CPU tests. */
    public static List<SourceDocument> loadProgramSources(String scenario, String... sourceFileNames) {
        return Arrays.stream(sourceFileNames)
                .map(fileName -> readSource("/jack-programs/" + scenario + "/" + fileName, fileName))
                .toList();
    }

    /** Preserves the LF offsets used by the projection and navigation fixtures. */
    public static SourceDocument projection(String scenario, String file) {
        String text = CompilerTextFixtures.readLfText("/jack-programs/trace-projection/" + scenario + "/" + file);
        return new SourceDocument(file, text);
    }

    /** Exercises nested expression ranges with CRLF on every checkout. */
    public static SourceDocument nestedExpressions() {
        SourceDocument source = projection("nested-expressions", "NestedExpressions.jack");
        return new SourceDocument(source.sourceFileName(), source.sourceCode().replace("\n", "\r\n"));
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

    /** Loads JACK inputs shared by optimization and trace tests. */
    public static SourceDocument optimizationProgram(String scenario, String sourceFileName) {
        return readSource("/jack-programs/" + scenario + "/" + sourceFileName, sourceFileName);
    }

    /** Loads JACK inputs for configured HTTP compilation tests. */
    public static String httpCompilationSource(String scenario, String sourceFileName) {
        return readSource("/jack-programs/http-compilation/" + scenario + "/" + sourceFileName, sourceFileName)
                .sourceCode();
    }

    /** Preserves CRLF diagnostic scenarios across Git checkout settings. */
    public static String httpCompilationCrlfSource(String scenario, String sourceFileName) {
        String source = httpCompilationSource(scenario, sourceFileName);
        return source.replace("\r\n", "\n").replace("\n", "\r\n");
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
