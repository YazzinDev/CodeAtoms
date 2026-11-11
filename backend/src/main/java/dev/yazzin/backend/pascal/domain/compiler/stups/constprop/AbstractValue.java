package dev.yazzin.backend.pascal.domain.compiler.stups.constprop;

public class AbstractValue {
    enum Type {
        UNDEF,
        CONSTANT,
        NAC
    }

    Type type;
    Object value; // Integer, Double, Boolean, String

    public AbstractValue(Type type, Object value) {
        this.type = type;
        this.value = value;
    }

    static AbstractValue NAC = new AbstractValue(Type.NAC, null);

    static AbstractValue merge(AbstractValue v1, AbstractValue v2) {
        if (v1 == null) return v2;
        if (v2 == null) return v1;

        if (v1.type == Type.NAC || v2.type == Type.NAC) return NAC;

        if (v1.type == Type.UNDEF) return v2;
        if (v2.type == Type.UNDEF) return v1;

        if (v1.type == Type.CONSTANT && v2.type == Type.CONSTANT) {
            if (v1.value.equals(v2.value)) {
                return v1; // Both equal
            }
        }

        // Different constants
        return NAC;
    }

    @Override
    public String toString() {
        if (type == Type.NAC) return "nac";
        if (type == Type.UNDEF) return "undef";
        return value.toString();
    }
}
