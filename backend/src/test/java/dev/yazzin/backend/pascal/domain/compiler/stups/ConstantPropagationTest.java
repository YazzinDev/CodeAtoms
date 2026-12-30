package dev.yazzin.backend.pascal.domain.compiler.stups;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.pascal.domain.compiler.stups.constprop.ConstantPropagationAnalyzer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import org.antlr.v4.runtime.CharStreams;
import org.antlr.v4.runtime.CommonTokenStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Pascal constant propagation")
class ConstantPropagationTest {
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
    @DisplayName("Propagated values match the expected constants at each source line")
    void reportsConstantsBySourceLine(String fixtureName) {
        // Arrange
        String fixturePath = "/pascal/stups/" + fixtureName + "/" + fixtureName;
        String sourceCode = readLfText(fixturePath + ".pas");
        String expectedConstants = readLfText(fixturePath + ".txt").stripTrailing();
        PascalLexer lexer = new PascalLexer(CharStreams.fromString(sourceCode));
        PascalParser parser = new PascalParser(new CommonTokenStream(lexer));
        PascalParser.ProgramFileContext parseTree = parser.programFile();
        assertThat(parser.getNumberOfSyntaxErrors()).isZero();
        ConstantPropagationAnalyzer constantPropagationAnalyzer = new ConstantPropagationAnalyzer();

        // Act
        constantPropagationAnalyzer.visit(parseTree);

        // Assert
        assertThat(constantPropagationAnalyzer.getConstantPropagationString()).isEqualTo(expectedConstants);
    }
}
