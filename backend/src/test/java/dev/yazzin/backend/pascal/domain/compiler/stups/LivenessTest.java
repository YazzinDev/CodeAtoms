package dev.yazzin.backend.pascal.domain.compiler.stups;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.readLfText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.compiler.stups.liveness.LivenessAnalyzer;
import org.antlr.v4.runtime.CharStreams;
import org.antlr.v4.runtime.CommonTokenStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Pascal liveness analysis")
class LivenessTest {
    @ParameterizedTest
    @CsvSource({
        "test11_liveness_parallel, 2",
        "test12_liveness_reuse, 1",
        "test13_liveness_while, 2",
        "test14_liveness_if_complex, 3",
        "test15_liveness_complex_nested, 5"
    })
    @DisplayName("The minimum register count reflects simultaneously live variables")
    void findsMinimumRegisterCount(String fixtureName, int expectedRegisters) {
        // Arrange
        String sourceCode = readLfText("/pascal/stups/" + fixtureName + "/" + fixtureName + ".pas");
        PascalLexer lexer = new PascalLexer(CharStreams.fromString(sourceCode));
        PascalParser parser = new PascalParser(new CommonTokenStream(lexer));
        PascalParser.ProgramFileContext parseTree = parser.programFile();
        assertThat(parser.getNumberOfSyntaxErrors()).isZero();
        LivenessAnalyzer livenessAnalyzer = new LivenessAnalyzer();

        // Act
        livenessAnalyzer.analyze(parseTree);

        // Assert
        assertThat(livenessAnalyzer.getMinRegisters()).isEqualTo(expectedRegisters);
    }
}
