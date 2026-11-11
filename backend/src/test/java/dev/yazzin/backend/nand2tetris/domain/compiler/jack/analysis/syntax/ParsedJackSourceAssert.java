package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.syntax;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.CompilationPhase;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.DiagnosticCode;
import dev.yazzin.backend.nand2tetris.domain.model.diagnostic.JackCompilationDiagnostic;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.List;
import org.assertj.core.api.AbstractAssert;

/** Assertions for parser outcomes and domain diagnostics, without positional list access. */
final class ParsedJackSourceAssert extends AbstractAssert<ParsedJackSourceAssert, ParsedJackSource> {
    private final String sourceCode;

    private ParsedJackSourceAssert(ParsedJackSource result, String sourceCode) {
        super(result, ParsedJackSourceAssert.class);
        this.sourceCode = sourceCode;
    }

    /** Starts checks on one parser invocation and its unchanged source text. */
    public static ParsedJackSourceAssert assertThatParseResult(ParsedJackSource result, String sourceCode) {
        return new ParsedJackSourceAssert(result, sourceCode);
    }

    /** Requires a successful result and no errors, including no ignored lexer errors. */
    public ParsedJackSourceAssert isSuccessful() {
        isNotNull();
        assertThat(actual.diagnostics()).as("compiler diagnostics").isEmpty();
        return this;
    }

    /** Requires a failed result with errors confined to the supplied compilation phase. */
    public ParsedJackSourceAssert hasOnlyDiagnostics(CompilationPhase phase) {
        isUnsuccessful();
        assertThat(actual.diagnostics())
                .isNotEmpty()
                .allSatisfy(diagnostic -> assertThat(diagnostic.phase()).isEqualTo(phase));
        return this;
    }

    /** Checks that a matching error selects the exact offending token in original UTF-16 text. */
    public ParsedJackSourceAssert hasDiagnostic(DiagnosticCode code, CompilationPhase phase, String selectedText) {
        isUnsuccessful();
        assertThat(diagnostics(code))
                .as("diagnostics with code %s", code)
                .isNotEmpty()
                .anySatisfy(diagnostic -> {
                    assertThat(diagnostic.phase()).isEqualTo(phase);
                    assertThat(diagnostic.range())
                            .as("nonempty diagnostic source span")
                            .isPresent();
                    SourceSpan span = diagnostic.range().orElseThrow();
                    assertThat(sourceCode.substring(span.startOffset(), span.endOffset() + 1))
                            .isEqualTo(selectedText);
                });
        return this;
    }

    /** Checks one-based line and UTF-16 column in the unchanged source text. */
    public ParsedJackSourceAssert hasDiagnosticPosition(DiagnosticCode code, int line, int column) {
        assertThat(diagnostics(code)).isNotEmpty().anySatisfy(diagnostic -> {
            assertThat(diagnostic.line()).as("source line").isEqualTo(line);
            assertThat(diagnostic.column()).as("UTF-16 source column").isEqualTo(column);
        });
        return this;
    }

    /** EOF has a position but must not fabricate a source span outside the original text. */
    public ParsedJackSourceAssert hasEofDiagnostic(int line, int column) {
        isUnsuccessful();
        assertThat(diagnostics(DiagnosticCode.SYNTAX_ERROR)).isNotEmpty().anySatisfy(diagnostic -> {
            assertThat(diagnostic.phase()).isEqualTo(CompilationPhase.PARSING);
            assertThat(diagnostic.range()).isEmpty();
            assertThat(diagnostic.line()).isEqualTo(line);
            assertThat(diagnostic.column()).isEqualTo(column);
        });
        return this;
    }

    /** Requires all diagnostics to retain the supplied document name, without filesystem access. */
    public ParsedJackSourceAssert hasDiagnosticFileName(String sourceFileName) {
        assertThat(actual.diagnostics())
                .isNotEmpty()
                .allSatisfy(
                        diagnostic -> assertThat(diagnostic.sourceFileName()).isEqualTo(sourceFileName));
        return this;
    }

    /** Checks that parsing preserves comments, whitespace and original line endings verbatim. */
    public ParsedJackSourceAssert preservesSourceText(String sourceCode) {
        assertThat(actual.source().sourceCode()).isEqualTo(sourceCode);
        return this;
    }

    /** Checks error collection by code without relying on ANTLR's recovery message wording. */
    public ParsedJackSourceAssert hasDiagnosticCount(DiagnosticCode code, int expectedCount) {
        assertThat(diagnostics(code)).as("number of %s diagnostics", code).hasSize(expectedCount);
        return this;
    }

    private void isUnsuccessful() {
        isNotNull();
        assertThat(actual.diagnostics()).as("failed parser invocation").isNotEmpty();
    }

    private List<JackCompilationDiagnostic> diagnostics(DiagnosticCode code) {
        return actual.diagnostics().stream()
                .filter(diagnostic -> diagnostic.code() == code)
                .toList();
    }
}
