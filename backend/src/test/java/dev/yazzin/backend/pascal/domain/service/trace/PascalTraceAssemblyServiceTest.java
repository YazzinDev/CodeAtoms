package dev.yazzin.backend.pascal.domain.service.trace;

import static dev.yazzin.backend.pascal.domain.service.trace.PascalTraceAssert.assertThatPascalTrace;
import static dev.yazzin.backend.pascal.support.PascalTraceTestFactory.collectedCompilation;
import static dev.yazzin.backend.pascal.support.PascalTraceTestFactory.traceAssemblyService;
import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import dev.yazzin.backend.pascal.domain.model.fragment.JasminFragmentType;
import dev.yazzin.backend.pascal.domain.model.fragment.PascalFragmentType;
import dev.yazzin.backend.pascal.domain.observation.trace.CollectedPascalCompilation;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationObservations;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalTextFragment;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalTreeFragment;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import dev.yazzin.backend.shared.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.shared.domain.model.trace.representation.content.TextRange;
import dev.yazzin.backend.shared.domain.service.trace.CompilationTraceValidationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("Pascal trace assembly with the Stups compiler")
class PascalTraceAssemblyServiceTest {
    @Test
    @DisplayName("A statement including its separator maps through the parse tree to the same Jasmin block")
    void mapsStatementIncludingSeparatorToJasmin() {
        // Arrange
        String sourceCode = "program hello; begin writeln(1); end.";
        int statementStart = sourceCode.indexOf("writeln");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_WRITELN_STATEMENT,
                        new TextRange(statementStart, statementStart + "writeln(1);".length() - 1),
                        JasminFragmentType.JASMIN_WRITELN_BLOCK,
                        "getstatic java/lang/System/out Ljava/io/PrintStream;\n    ldc 1\n    invokevirtual java/io/PrintStream/println(I)V");
    }

    @Test
    @DisplayName("Trace assembly uses the collected fragments and relations in representation order")
    void projectsCollectedFragmentsAndRelations() {
        // Arrange
        SourceDocument sourceDocument = new SourceDocument("hello.pas", "program hello; begin writeln(1) end.");
        CollectedPascalCompilation collectedCompilation = collectedCompilation(sourceDocument);
        PascalCompilationObservations observations = collectedCompilation.observations();

        // Act
        CompilationTrace trace = traceAssemblyService().assemble(collectedCompilation);

        // Assert
        assertThat(trace.representations())
                .extracting(representation -> representation.fragments())
                .containsExactly(
                        observations.sourceFragments().stream()
                                .map(PascalTextFragment::fragment)
                                .toList(),
                        observations.treeFragments().stream()
                                .map(PascalTreeFragment::fragment)
                                .toList(),
                        observations.jasminFragments().stream()
                                .map(PascalTextFragment::fragment)
                                .toList());
        assertThat(trace.relations()).containsExactlyElementsOf(observations.relations());
    }

    @Test
    @DisplayName("A complete Pascal program with nested control flow produces a valid fragment graph")
    void assemblesValidControlFlowTrace() {
        // Arrange
        String sourceCode = readLfText("/pascal/stups/test44_large_program/test44_large_program.pas");
        SourceDocument sourceDocument = new SourceDocument("control.pas", sourceCode);
        CollectedPascalCompilation collectedCompilation = collectedCompilation(sourceDocument);

        // Act
        CompilationTrace trace = traceAssemblyService().assemble(collectedCompilation);

        // Assert
        assertThatCode(() -> new CompilationTraceValidationService().validate(trace))
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Pascal source constructs map to parse-tree nodes using UTF-16 source offsets")
    void mapsSourceConstructAfterSupplementaryCharacter() {
        // Arrange
        String sourceCode = "{\uD801\uDC00}\r\nprogram hello; begin writeln('Hi'); end.";
        int literalStart = sourceCode.indexOf("'Hi'");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasSourceFragmentMappedToTree(
                        PascalFragmentType.PASCAL_STRING_CONSTANT,
                        new TextRange(literalStart, literalStart + "'Hi'".length() - 1));
    }

    @Test
    @DisplayName("The complete parse tree retains grammar wrappers, punctuation, keywords and EOF")
    void preservesCompleteParseTree() {
        // Arrange
        String sourceCode = "program source; begin writeln((1)); end.";

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasParseTreeShape(
                        "(programFile program source ; (mainBlock begin (statementList (statement (writelnStatement writeln ( (expression ( (expression (literal 1)) )) ))) ; statement) end .) <EOF>)");
    }

    @Test
    @DisplayName("Repeated literals map to their own generated instruction ranges")
    void mapsRepeatedLiteralsSeparately() {
        // Arrange
        String sourceCode = "program repeated; var x: integer; begin x := (1 + 1) * 2 end.";
        int firstLiteralOffset = sourceCode.indexOf("1 + 1");
        int secondLiteralOffset = sourceCode.indexOf("1", firstLiteralOffset + 1);

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasSeparateLiteralOutput(
                        new TextRange(firstLiteralOffset, firstLiteralOffset),
                        new TextRange(secondLiteralOffset, secondLiteralOffset),
                        "ldc 1");
    }

    @Test
    @DisplayName("Jasmin ranges use UTF-16 offsets after a supplementary character in the output")
    void mapsJasminAfterSupplementaryCharacter() {
        // Arrange
        String sourceCode = "program hello; begin writeln('\uD801\uDC00'); writeln(2) end.";
        int literalOffset = sourceCode.indexOf("2");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_INTEGER_CONSTANT,
                        new TextRange(literalOffset, literalOffset),
                        JasminFragmentType.JASMIN_CONSTANT,
                        "ldc 2");
    }

    @Test
    @DisplayName("A parenthesized tree node and its source expression share one Jasmin template fragment")
    void mapsSharedTemplateToBothExpressions() {
        // Arrange
        String sourceCode = "program repeated; var x: integer; begin x := (1 + 1) * 2 end.";
        int innerStart = sourceCode.indexOf("1 + 1");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasSharedParenthesizedOutput(
                        new TextRange(innerStart, innerStart + "1 + 1".length() - 1), "ldc 1\n    ldc 1\n    iadd");
    }

    @Test
    @DisplayName("Nested expression templates retain their parent relation in the trace")
    void connectsNestedTemplateFragments() {
        // Arrange
        String sourceCode = "program math; begin writeln(10 + 5 * 2) end.";
        int enclosingStart = sourceCode.indexOf("10 + 5 * 2");
        int innerStart = sourceCode.indexOf("5 * 2");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasNestedArithmeticTemplates(
                        new TextRange(enclosingStart, enclosingStart + "10 + 5 * 2".length() - 1),
                        new TextRange(innerStart, innerStart + "5 * 2".length() - 1));
    }

    @Test
    @DisplayName("Directly visited statement lists map to their generated Jasmin block")
    void observesDirectStatementListVisits() {
        // Arrange
        String sourceCode = "program hello; begin writeln(1) end.";
        int statementStart = sourceCode.indexOf("writeln(1)");

        // Act
        CompilationTrace trace = assembleTrace(sourceCode);

        // Assert
        assertThatPascalTrace(trace)
                .hasMappedJasminText(
                        PascalFragmentType.PASCAL_STATEMENT_BLOCK,
                        new TextRange(statementStart, statementStart + "writeln(1)".length() - 1),
                        JasminFragmentType.JASMIN_STATEMENT_BLOCK,
                        "getstatic java/lang/System/out Ljava/io/PrintStream;\n    ldc 1\n    invokevirtual java/io/PrintStream/println(I)V");
    }

    /** Assembles a real compiler result and checks its complete graph before inspecting mappings. */
    private CompilationTrace assembleTrace(String sourceCode) {
        SourceDocument sourceDocument = new SourceDocument("test.pas", sourceCode);
        CollectedPascalCompilation collectedCompilation = collectedCompilation(sourceDocument);
        CompilationTrace trace = traceAssemblyService().assemble(collectedCompilation);
        new CompilationTraceValidationService().validate(trace);
        return trace;
    }
}
