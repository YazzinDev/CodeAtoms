package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.*;
import java.util.HashMap;
import java.util.Map;

/** Retains parameters and locals, with class declarations as the enclosing scope. */
public final class JackSubroutineScope {
    private final JackClassScope classScope;
    private final Map<String, VariableSymbol> variablesByName = new HashMap<>();
    private int argumentCount;
    private int localCount;

    /** Reserves argument zero for the implicit object receiver of a method. */
    JackSubroutineScope(JackClassScope classScope, SubroutineKind kind) {
        this.classScope = classScope;
        argumentCount = kind == SubroutineKind.METHOD ? 1 : 0;
    }

    /** Allows shadowing class variables while rejecting duplicate parameters or locals. */
    public boolean containsSubroutineVariable(String name) {
        return variablesByName.containsKey(name);
    }

    /** Assigns explicit parameters their VM argument indices in declaration order. */
    public void declareParameter(String name, JackType type) {
        variablesByName.put(name, new VariableSymbol(name, type, VariableKind.ARGUMENT, argumentCount++));
    }

    /** Assigns locals their own zero-based storage indices. */
    public void declareLocalVariable(String name, JackType type) {
        variablesByName.put(name, new VariableSymbol(name, type, VariableKind.LOCAL, localCount++));
    }

    /** Prefers the current subroutine's declaration before consulting the enclosing class. */
    public VariableSymbol resolveVariable(String name) {
        VariableSymbol variable = variablesByName.get(name);
        return variable != null ? variable : classScope.resolveVariable(name);
    }
}
