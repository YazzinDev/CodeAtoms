package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.*;
import java.util.Locale;

/** Formats constant expressions as JACK text for folding and propagation steps. */
final class ConstantExpressionText {
    private ConstantExpressionText() {}

    /** Uses the same operator symbols and boolean keywords as the optimized JACK source. */
    static String format(ExpressionNode expression) {
        return switch (expression) {
            case IntegerLiteralNode literal -> Integer.toString(literal.literalValue());
            case KeywordConstantNode keyword -> keyword.constant().name().toLowerCase(Locale.ROOT);
            case UnaryExpressionNode unary -> unary.operator().operator().symbol() + operandText(unary.operand());
            case BinaryExpressionNode binary ->
                operandText(binary.left()) + " " + binary.operator().operator().symbol() + " "
                        + operandText(binary.right());
            default -> throw new IllegalArgumentException("Expected a constant expression");
        };
    }

    /** Keeps nested operations grouped so consecutive signs are easy to read. */
    private static String operandText(ExpressionNode operand) {
        String text = format(operand);
        if (operand instanceof UnaryExpressionNode || operand instanceof BinaryExpressionNode) {
            return "(" + text + ")";
        }
        return text;
    }
}
