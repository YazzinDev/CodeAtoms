package dev.yazzin.backend.pascal.domain.compiler.stups.constprop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.arguments;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalLexer;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import java.util.Map;
import java.util.stream.Stream;
import org.antlr.v4.runtime.CharStreams;
import org.antlr.v4.runtime.CommonTokenStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Pascal constant expression evaluation")
class ExpressionEvaluatorTest {
    @ParameterizedTest
    @MethodSource("constantExpressions")
    @DisplayName("Constant expressions preserve the result type and operator precedence")
    void evaluatesConstantExpressions(String expression, Object expectedValue) {
        // Arrange
        PascalParser.ExpressionContext parsedExpression = parseExpression(expression);
        ExpressionEvaluator evaluator = new ExpressionEvaluator(Map.of());

        // Act
        AbstractValue result = evaluator.visit(parsedExpression);

        // Assert
        assertThat(result.type).isEqualTo(AbstractValue.Type.CONSTANT);
        assertThat(result.value).isEqualTo(expectedValue);
    }

    private static Stream<Arguments> constantExpressions() {
        return Stream.of(
                arguments("2 + 3 * 4", 14),
                arguments("-(9 - 2) / 2", -3),
                arguments("+17 mod 5", 2),
                arguments("2.5 * (4.0 - 1.0)", 7.5),
                arguments("-3.5 + 1.0 / 2.0", -3.0),
                arguments("2 + 1.5", 3.5),
                arguments("3.5 - 2", 1.5),
                arguments("2 * 1.5", 3.0),
                arguments("7 / 2.0", 3.5),
                arguments("not false and true", true),
                arguments("false and true", false),
                arguments("true or false", true),
                arguments("false or true", true),
                arguments("true = false", false),
                arguments("true <> false", true),
                arguments("'one' = 'one'", true),
                arguments("'one' <> 'two'", true),
                arguments("3 = 3", true),
                arguments("3 <> 3", false),
                arguments("3 < 3", false),
                arguments("4 > 3", true),
                arguments("3 <= 3", true),
                arguments("3 >= 4", false),
                arguments("2.5 = 2.5", true),
                arguments("2.5 <> 2.0", true),
                arguments("2.5 < 2.0", false),
                arguments("2.5 > 2.5", false),
                arguments("2.5 <= 2.5", true),
                arguments("2.5 >= 2.0", true),
                arguments("2 = 2.0", true),
                arguments("2.5 <> 2", true),
                arguments("2 < 2.5", true),
                arguments("2.5 > 3", false),
                arguments("2 <= 2.0", true),
                arguments("2.0 >= 2", true));
    }

    @ParameterizedTest
    @ValueSource(strings = {"7 / 0", "7 mod 0", "unknown * 2", "2 + unknown", "-unknown"})
    @DisplayName("An unknown operand or zero integer divisor prevents constant propagation")
    void leavesResultNonconstant(String expression) {
        // Arrange
        PascalParser.ExpressionContext parsedExpression = parseExpression(expression);
        ExpressionEvaluator evaluator = new ExpressionEvaluator(Map.of("unknown", AbstractValue.NAC));

        // Act
        AbstractValue result = evaluator.visit(parsedExpression);

        // Assert
        assertThat(result.type).isEqualTo(AbstractValue.Type.NAC);
    }

    /** Parses a complete expression so a valid prefix cannot hide a malformed test input. */
    private PascalParser.ExpressionContext parseExpression(String expression) {
        PascalLexer lexer = new PascalLexer(CharStreams.fromString(expression));
        PascalParser parser = new PascalParser(new CommonTokenStream(lexer));
        PascalParser.ExpressionContext parsedExpression = parser.expression();
        assertThat(parser.getNumberOfSyntaxErrors()).isZero();
        assertThat(parser.getCurrentToken().getType()).isEqualTo(PascalParser.EOF);
        return parsedExpression;
    }
}
