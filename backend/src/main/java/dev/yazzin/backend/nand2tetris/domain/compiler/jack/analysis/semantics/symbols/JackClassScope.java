package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.*;
import java.util.HashMap;
import java.util.Map;

/** Keeps static and field declarations separate from subroutine parameters and locals. */
public final class JackClassScope {
    private final Map<String, VariableSymbol> variablesByName = new HashMap<>();
    private int staticCount;
    private int fieldCount;

    /** Checks duplicates before declarations change the class scope. */
    public boolean containsVariable(String name) {
        return variablesByName.containsKey(name);
    }

    /** Allocates independent indices for the static and field storage segments. */
    public void declareVariable(String name, JackType type, VariableKind kind) {
        int index = kind == VariableKind.STATIC ? staticCount++ : fieldCount++;
        variablesByName.put(name, new VariableSymbol(name, type, kind, index));
    }

    /** Returns the class declaration shared by subsequent reads and writes. */
    public VariableSymbol resolveVariable(String name) {
        return variablesByName.get(name);
    }
}
