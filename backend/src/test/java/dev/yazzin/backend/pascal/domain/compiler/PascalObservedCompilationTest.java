package dev.yazzin.backend.pascal.domain.compiler;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.pascal.domain.compiler.stups.compile.CodeGenerator;
import dev.yazzin.backend.pascal.domain.compiler.stups.compile.TypeChecker;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.model.PascalCompilationResult;
import dev.yazzin.backend.pascal.domain.observation.trace.PascalCompilationTraceObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceDocument;
import org.antlr.v4.runtime.CharStreams;
import org.antlr.v4.runtime.CommonTokenStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Observed Pascal compilation")
class PascalObservedCompilationTest {
    @ParameterizedTest
    @ValueSource(
            strings = {
                "test01_hello",
                "test02_math",
                "test04_loop",
                "test05_func",
                "test19_nested_if",
                "test21_recursion_fact",
                "test31_double_arithmetic",
                "test42_empty_statement",
                "test44_large_program"
            })
    @DisplayName("Observed rendering preserves the original Stups Jasmin output")
    void preservesUnobservedJasminOutput(String fixtureName) {
        // Arrange
        String sourceCode = readLfText("/pascal/stups/" + fixtureName + "/" + fixtureName + ".pas");
        PascalLexer lexer = new PascalLexer(CharStreams.fromString(sourceCode));
        PascalParser parser = new PascalParser(new CommonTokenStream(lexer));
        PascalParser.ProgramFileContext parseTree = parser.programFile();
        TypeChecker typeChecker = new TypeChecker();
        typeChecker.visit(parseTree);
        CodeGenerator originalCodeGenerator = new CodeGenerator(
                typeChecker.getNodeTypes(),
                typeChecker.getGlobalScope(),
                parseTree.ID().getText());
        String expectedJasmin = originalCodeGenerator.visit(parseTree).render().replace(System.lineSeparator(), "\n");
        PascalCompilationTraceObserver traceObserver = new PascalCompilationTraceObserver();

        // Act
        PascalCompilationResult compilationResult =
                new StupsPascalCompiler().compile(new SourceDocument(fixtureName + ".pas", sourceCode), traceObserver);

        // Assert
        assertThat(compilationResult)
                .isInstanceOfSatisfying(
                        PascalCompilationResult.Success.class,
                        success -> assertThat(success.jasmin())
                                .as("unchanged Jasmin output for %s", fixtureName)
                                .isEqualTo(expectedJasmin));
    }
}
