package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax;

import static dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax.ParsedJackSourceAssert.assertThatParseResult;
import static dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationPhase.*;
import static dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode.*;
import static dev.yazzin.backend.support.source.JackSourceTestFactory.SOURCE_FILE_NAME;

import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.support.source.JackSourceTestFactory;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Jack syntax for compiler reference programs")
class JackSourceParserTest {
    private final JackSourceParser parser = new JackSourceParser();

    @Test
    @DisplayName("Accepts the assignment reference program")
    void acceptsAssignmentReferenceProgram() {
        // Arrange
        String source = JackSourceTestFactory.assignment();

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).isSuccessful().preservesSourceText(source);
    }

    @Test
    @DisplayName("Accepts multiple functions, comma declarations, parentheses and unary minus")
    void acceptsAllSupportedExpressionForms() {
        // Arrange
        String source = JackSourceTestFactory.supportedExpressions();

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).isSuccessful();
    }

    @Test
    @DisplayName("Preserves CRLF and comments without treating keywords or symbols inside them as code")
    void ignoresCommentsAndPreservesOriginalLineEndings() {
        // Arrange
        String source =
                ("/* if while do */\n// a class @\n" + JackSourceTestFactory.assignment()).replace("\n", "\r\n");

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).isSuccessful().preservesSourceText(source);
    }

    @Test
    @DisplayName("Collects lexer and parser diagnostics for the same invalid assignment")
    void collectsLexerAndParserErrors() {
        // Arrange
        String source = JackSourceTestFactory.functionWithBody("var int x; let x = @; return;");

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source)
                .hasDiagnostic(LEXICAL_ERROR, LEXING, "@")
                .hasDiagnostic(SYNTAX_ERROR, PARSING, ";")
                .hasDiagnosticFileName(SOURCE_FILE_NAME);
    }

    @Test
    @DisplayName("Rejects a recovered missing semicolon instead of accepting the repaired tree")
    void rejectsRecoveredSyntaxErrors() {
        // Arrange
        String source = JackSourceTestFactory.functionWithBody("let x = 1 return;");

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source)
                .hasOnlyDiagnostics(PARSING)
                .hasDiagnostic(SYNTAX_ERROR, PARSING, "return")
                .hasDiagnosticFileName(SOURCE_FILE_NAME);
    }

    @Test
    @DisplayName("Requires EOF after the single class declaration")
    void rejectsUnconsumedTrailingInput() {
        // Arrange
        String source = JackSourceTestFactory.assignment() + "class Other {}";

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).hasDiagnostic(SYNTAX_ERROR, PARSING, "class");
    }

    @Test
    @DisplayName("EOF errors have a one-based position and no fabricated text range")
    void reportsEndOfFileWithoutASelectableRange() {
        // Arrange
        String source = "class Main {";

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).hasEofDiagnostic(1, 13).hasDiagnosticFileName(SOURCE_FILE_NAME);
    }

    @Test
    @DisplayName("Empty input produces an EOF diagnostic at line one and column one")
    void rejectsEmptyInput() {
        // Arrange
        String source = "";

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).hasEofDiagnostic(1, 1);
    }

    @Test
    @DisplayName("Preserves diagnostic positions after a comment")
    void positionsErrorsAfterComment() {
        // Arrange
        String source = "/*a*/ @\r\n" + JackSourceTestFactory.assignment();

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source)
                .hasDiagnostic(LEXICAL_ERROR, LEXING, "@")
                .hasDiagnosticPosition(LEXICAL_ERROR, 1, 7);
    }

    @Test
    @DisplayName("Lexer diagnostics use UTF-16 positions after a supplementary character")
    void positionsErrorsAfterSupplementaryCharacter() {
        // Arrange
        String source = "/*\uD801\uDC00*/ @\r\n" + JackSourceTestFactory.assignment();

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source)
                .hasDiagnostic(LEXICAL_ERROR, LEXING, "@")
                .hasDiagnosticPosition(LEXICAL_ERROR, 1, 8);
    }

    @Test
    @DisplayName("Parser invocations do not share errors or recognizer state")
    void isolatesRepeatedInvocations() {
        // Arrange
        String source = JackSourceTestFactory.assignment();
        String invalidSource = source + "@";

        // Act
        ParsedJackSource firstResult = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));
        ParsedJackSource invalidResult = parser.parse(new SourceDocument(SOURCE_FILE_NAME, invalidSource));
        ParsedJackSource lastResult = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(firstResult, source).isSuccessful();
        assertThatParseResult(invalidResult, invalidSource).hasDiagnostic(LEXICAL_ERROR, LEXING, "@");
        assertThatParseResult(lastResult, source).isSuccessful();
    }

    @Test
    @DisplayName("Leaves name resolution, return rules and integer bounds to semantic analysis")
    void doesNotMixSemanticChecksIntoSyntaxAnalysis() {
        // Arrange
        String source = JackSourceTestFactory.functionWithBody("let unknown = 32768; return 1;");

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).isSuccessful();
    }

    @Test
    @DisplayName("Collects multiple lexical errors from a single document")
    void collectsAllLexicalErrors() {
        // Arrange
        String source = JackSourceTestFactory.functionWithBody("let x = @ + #; return;");

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source)
                .hasDiagnosticCount(LEXICAL_ERROR, 2)
                .hasDiagnostic(LEXICAL_ERROR, LEXING, "@")
                .hasDiagnostic(LEXICAL_ERROR, LEXING, "#");
    }

    @Test
    @DisplayName("Collects malformed expressions in multiple statements before AST construction")
    void collectsSyntaxErrorsAcrossStatements() {
        // Arrange
        String source = JackSourceTestFactory.functionWithBody("var int x; let x = 2 + ; let x = 4 + ; return;");

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source)
                .hasOnlyDiagnostics(PARSING)
                .hasDiagnostic(SYNTAX_ERROR, PARSING, ";")
                .hasDiagnosticCount(SYNTAX_ERROR, 2);
    }

    @Test
    @DisplayName("Jack keywords cannot be used as identifiers")
    void keepsJackKeywordsReserved() {
        // Arrange
        String source = JackSourceTestFactory.functionWithBody("var int true; return;");

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).hasOnlyDiagnostics(PARSING).hasDiagnostic(SYNTAX_ERROR, PARSING, "true");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/**/", "/***/", "/* ** text **/", "// end of file"})
    @DisplayName("Accepts comment terminators and trailing line comments without lexical errors")
    void handlesCommentDelimiters(String comment) {
        // Arrange
        String source = JackSourceTestFactory.assignment() + comment;

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source).isSuccessful();
    }

    @Test
    @DisplayName("Reports syntax positions in the original CRLF source")
    void positionsSyntaxErrorsAfterCrLf() {
        // Arrange
        String source = "class Main {\r\n  function void main() { let x = ; return; }\r\n}";

        // Act
        ParsedJackSource result = parser.parse(new SourceDocument(SOURCE_FILE_NAME, source));

        // Assert
        assertThatParseResult(result, source)
                .hasDiagnostic(SYNTAX_ERROR, PARSING, ";")
                .hasDiagnosticPosition(SYNTAX_ERROR, 2, 34);
    }
}
