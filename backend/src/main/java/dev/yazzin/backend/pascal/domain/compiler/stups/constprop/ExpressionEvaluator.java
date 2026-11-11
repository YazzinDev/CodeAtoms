package dev.yazzin.backend.pascal.domain.compiler.stups.constprop;

import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParser;
import dev.yazzin.backend.pascal.domain.compiler.stups.generated.PascalParserBaseVisitor;
import java.util.Map;

public class ExpressionEvaluator extends PascalParserBaseVisitor<AbstractValue> {

    private final Map<String, AbstractValue> state;

    public ExpressionEvaluator(Map<String, AbstractValue> state) {
        this.state = state;
    }

    @Override
    public AbstractValue visitLiteralExpr(PascalParser.LiteralExprContext ctx) {
        var lit = ctx.literal();
        if (lit.INTEGER_LIT() != null) {
            return new AbstractValue(AbstractValue.Type.CONSTANT, Integer.parseInt(lit.getText()));
        }
        if (lit.DOUBLE_LIT() != null) {
            return new AbstractValue(AbstractValue.Type.CONSTANT, Double.parseDouble(lit.getText()));
        }
        if (lit.TRUE() != null) {
            return new AbstractValue(AbstractValue.Type.CONSTANT, true);
        }
        if (lit.FALSE() != null) {
            return new AbstractValue(AbstractValue.Type.CONSTANT, false);
        }
        if (lit.STRING_LIT() != null) {
            String s = lit.getText();
            return new AbstractValue(AbstractValue.Type.CONSTANT, s.substring(1, s.length() - 1));
        }
        return AbstractValue.NAC;
    }

    @Override
    public AbstractValue visitIdentifierExpr(PascalParser.IdentifierExprContext ctx) {
        String name = ctx.ID().getText();
        return state.getOrDefault(name, AbstractValue.NAC);
    }

    @Override
    public AbstractValue visitParenthesesExpr(PascalParser.ParenthesesExprContext ctx) {
        return visit(ctx.expression());
    }

    @Override
    public AbstractValue visitAdditiveExpr(PascalParser.AdditiveExprContext ctx) {
        AbstractValue left = visit(ctx.expression(0));
        AbstractValue right = visit(ctx.expression(1));
        String op = ctx.op.getText();
        return computeBinary(left, right, op);
    }

    @Override
    public AbstractValue visitMultiplicativeExpr(PascalParser.MultiplicativeExprContext ctx) {
        AbstractValue left = visit(ctx.expression(0));
        AbstractValue right = visit(ctx.expression(1));
        String op = ctx.op.getText();
        return computeBinary(left, right, op);
    }

    @Override
    public AbstractValue visitRelationalExpr(PascalParser.RelationalExprContext ctx) {
        AbstractValue left = visit(ctx.expression(0));
        AbstractValue right = visit(ctx.expression(1));
        String op = ctx.relOp().getText();
        return computeBinary(left, right, op);
    }

    @Override
    public AbstractValue visitUnaryExpr(PascalParser.UnaryExprContext ctx) {
        AbstractValue val = visit(ctx.expression());

        if (val.type != AbstractValue.Type.CONSTANT) return val;

        String op = ctx.op.getText();
        try {
            if (op.equalsIgnoreCase("not") && val.value instanceof Boolean b) {
                return new AbstractValue(AbstractValue.Type.CONSTANT, !b);
            }
            if (op.equals("-")) {
                if (val.value instanceof Integer i) return new AbstractValue(AbstractValue.Type.CONSTANT, -i);
                if (val.value instanceof Double d) return new AbstractValue(AbstractValue.Type.CONSTANT, -d);
            }
            if (op.equals("+")) return val;

        } catch (Exception e) {
            return AbstractValue.NAC;
        }
        return AbstractValue.NAC;
    }

    private AbstractValue computeBinary(AbstractValue v1, AbstractValue v2, String op) {
        if (v1.type == AbstractValue.Type.NAC || v2.type == AbstractValue.Type.NAC) return AbstractValue.NAC;
        if (v1.type == AbstractValue.Type.UNDEF || v2.type == AbstractValue.Type.UNDEF) return v1;

        Object o1 = v1.value;
        Object o2 = v2.value;

        try {
            if ((o1 instanceof Integer i1 && o2 instanceof Integer i2)) {
                switch (op.toLowerCase()) {
                    case "+":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 + i2);
                    case "-":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 - i2);
                    case "*":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 * i2);
                    case "/":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 / i2);
                    case "mod":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 % i2);
                    case "=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1.equals(i2));
                    case "<>":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, !i1.equals(i2));
                    case "<":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 < i2);
                    case ">":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 > i2);
                    case "<=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 <= i2);
                    case ">=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, i1 >= i2);
                }
            }

            if (o1 instanceof Boolean b1 && o2 instanceof Boolean b2) {
                switch (op.toLowerCase()) {
                    case "and":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, b1 && b2);
                    case "or":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, b1 || b2);
                    case "=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, b1 == b2);
                    case "<>":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, b1 != b2);
                }
            }

            if (o1 instanceof String s1 && o2 instanceof String s2) {
                switch (op) {
                    case "=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, s1.equals(s2));
                    case "<>":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, !s1.equals(s2));
                }
            }

            if (o1 instanceof Double d1 && o2 instanceof Double d2) {
                switch (op.toLowerCase()) {
                    case "+":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 + d2);
                    case "-":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 - d2);
                    case "*":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 * d2);
                    case "/":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 / d2);
                    case "mod":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 % d2);
                    case "=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1.equals(d2));
                    case "<>":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, !d1.equals(d2));
                    case "<":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 < d2);
                    case ">":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 > d2);
                    case "<=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 <= d2);
                    case ">=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 >= d2);
                }
            }

            if (o1 instanceof Number n1 && o2 instanceof Number n2) {

                double d1 = n1.doubleValue();
                double d2 = n2.doubleValue();

                switch (op.toLowerCase()) {
                    case "+":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 + d2);
                    case "-":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 - d2);
                    case "*":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 * d2);
                    case "/":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 / d2);
                    case "mod":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 % d2);
                    case "=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 == d2);
                    case "<>":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 != d2);
                    case "<":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 < d2);
                    case ">":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 > d2);
                    case "<=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 <= d2);
                    case ">=":
                        return new AbstractValue(AbstractValue.Type.CONSTANT, d1 >= d2);
                }
            }

        } catch (Exception e) {
            return AbstractValue.NAC;
        }

        return AbstractValue.NAC;
    }

    @Override
    protected AbstractValue defaultResult() {
        return AbstractValue.NAC;
    }
}
