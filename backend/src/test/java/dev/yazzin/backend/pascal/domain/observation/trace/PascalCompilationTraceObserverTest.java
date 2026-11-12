package dev.yazzin.backend.pascal.domain.observation.trace;

import static dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType.*;
import static dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationObservationsAssert.assertThatPascalObservations;
import static dev.yazzin.backend.pascal.support.PascalTraceTestFactory.collectedCompilation;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Pascal source fragment roles")
class PascalCompilationTraceObserverTest {
    @Test
    @DisplayName("A final statement includes its trailing separator in the source fragment")
    void includesFinalStatementSeparator() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument("final.pas", "program final; begin writeln(1); end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_WRITELN_STATEMENT, "writeln(1);");
    }

    @Test
    @DisplayName("Each statement includes only its own separator")
    void includesSeparatorsBetweenStatements() {
        // Arrange
        SourceDocument sourceDocument =
                new SourceDocument("statements.pas", "program statements; begin writeln(1); writeln(2); end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_WRITELN_STATEMENT, "writeln(1);", "writeln(2);");
    }

    @Test
    @DisplayName("A separator after a skipped comment remains part of the statement range")
    void includesSeparatorAfterComment() {
        // Arrange
        SourceDocument sourceDocument =
                new SourceDocument("comment.pas", "program comment; begin writeln(1) { note } ; end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_WRITELN_STATEMENT, "writeln(1) { note } ;");
    }

    @Test
    @DisplayName("Statement separators retain UTF-16 source positions after supplementary characters")
    void includesSeparatorAfterSupplementaryCharacter() {
        // Arrange
        SourceDocument sourceDocument =
                new SourceDocument("unicode.pas", "program unicode; begin writeln('\uD801\uDC00'); end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_WRITELN_STATEMENT, "writeln('\uD801\uDC00');");
    }

    @Test
    @DisplayName("A statement without a separator ends at its own last character")
    void keepsStatementWithoutSeparator() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument("no_separator.pas", "program simple; begin writeln(1) end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_WRITELN_STATEMENT, "writeln(1)");
    }

    @Test
    @DisplayName("A separator after an if statement belongs to the complete if rather than its branches")
    void assignsControlFlowSeparatorToOuterStatement() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument(
                "control.pas", "program control; begin if true then writeln(1) else writeln(2); writeln(3) end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_IF_STATEMENT, "if true then writeln(1) else writeln(2);")
                .hasSourceTexts(PASCAL_WRITELN_STATEMENT, "writeln(1)", "writeln(2)", "writeln(3)");
    }

    @Test
    @DisplayName("A nested compound statement includes its separator in the enclosing block fragment")
    void includesCompoundStatementSeparator() {
        // Arrange
        SourceDocument sourceDocument =
                new SourceDocument("blocks.pas", "program blocks; begin begin writeln(1) end; writeln(2) end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(
                        PASCAL_STATEMENT_BLOCK,
                        "begin writeln(1) end; writeln(2)",
                        "begin writeln(1) end;",
                        "writeln(1)");
    }

    @Test
    @DisplayName("Source containment connects constructs across grammar-only ancestors")
    void connectsNearestSourceAncestors() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument("parents.pas", "program parents; begin writeln((1)) end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceContainment(PASCAL_PROGRAM, PASCAL_STATEMENT_BLOCK)
                .hasSourceContainment(PASCAL_WRITELN_STATEMENT, PASCAL_INTEGER_CONSTANT);
    }

    @Test
    @DisplayName("The same identifier has distinct declaration, assignment target and reference roles")
    void distinguishesIdentifierRoles() {
        // Arrange
        SourceDocument sourceDocument =
                new SourceDocument("roles.pas", "program roles; var value: integer; begin value := value + 1 end.");
        int declarationStart = sourceDocument.sourceCode().indexOf("value:");
        int targetStart = sourceDocument.sourceCode().indexOf("value :=");
        int referenceStart = sourceDocument.sourceCode().indexOf("value +");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceSpans(PASCAL_GLOBAL_VARIABLE, new SourceSpan(declarationStart, declarationStart + 4))
                .hasSourceSpans(PASCAL_ASSIGNMENT_TARGET, new SourceSpan(targetStart, targetStart + 4))
                .hasSourceSpans(PASCAL_VARIABLE_REFERENCE, new SourceSpan(referenceStart, referenceStart + 4));
    }

    @Test
    @DisplayName("Every name in a grouped declaration receives its global, local or parameter role")
    void classifiesGroupedDeclarations() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument("declarations.pas", """
                program declarations;
                var first, second: integer;
                function sum(left, right: integer): integer;
                var local, copy: integer;
                begin
                    local := left;
                    copy := right;
                    sum := local + copy
                end;
                begin first := sum(second, 1) end.
                """);

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_GLOBAL_VARIABLE, "first", "second")
                .hasSourceTexts(PASCAL_LOCAL_VARIABLE, "local", "copy")
                .hasSourceTexts(PASCAL_PARAMETER, "left", "right");
    }

    @Test
    @DisplayName("Literal fragments identify integer, double, string and boolean constants")
    void classifiesLiteralValues() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument("constants.pas", """
                program constants;
                begin
                    writeln(1);
                    writeln(1.5);
                    writeln('text');
                    writeln(true);
                    writeln(false)
                end.
                """);

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_INTEGER_CONSTANT, "1")
                .hasSourceTexts(PASCAL_DOUBLE_CONSTANT, "1.5")
                .hasSourceTexts(PASCAL_STRING_CONSTANT, "'text'")
                .hasSourceTexts(PASCAL_BOOLEAN_CONSTANT, "true", "false");
    }

    @Test
    @DisplayName("Unary, arithmetic and comparison operators have selectable source fragments")
    void observesExpressionOperators() {
        // Arrange
        SourceDocument sourceDocument =
                new SourceDocument("operators.pas", "program operators; begin writeln(-1 + 2 * 3 < 4) end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThatPascalObservations(observations, sourceDocument)
                .hasSourceTexts(PASCAL_OPERATOR, "-", "+", "*", "<")
                .hasSourceTexts(PASCAL_UNARY_EXPRESSION, "-1")
                .hasSourceTexts(PASCAL_BINARY_EXPRESSION, "-1 + 2 * 3 < 4", "-1 + 2 * 3", "2 * 3");
    }

    @Test
    @DisplayName("Source fragments describe language constructs while grammar-only nodes stay in the parse tree")
    void collectsOnlySourceConstructs() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument("source.pas", "program source; begin writeln((1)); end.");

        // Act
        PascalCompilationObservations observations =
                collectedCompilation(sourceDocument).observations();

        // Assert
        assertThat(observations.sourceFragments())
                .extracting(sourceFragment -> sourceFragment.fragment().type())
                .as("source constructs in tree order")
                .containsExactly(
                        PASCAL_PROGRAM, PASCAL_STATEMENT_BLOCK, PASCAL_WRITELN_STATEMENT, PASCAL_INTEGER_CONSTANT);
    }
}
