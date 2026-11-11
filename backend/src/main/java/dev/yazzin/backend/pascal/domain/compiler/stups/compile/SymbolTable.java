package dev.yazzin.backend.pascal.domain.compiler.stups.compile;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class SymbolTable {
    private final Map<String, Type> variables = new HashMap<>();
    private final Map<String, List<Type>> functionSignatures = new HashMap<>();
    private final SymbolTable parent;

    public SymbolTable(SymbolTable parent) {
        this.parent = parent;
    }

    public void define(String name, Type type) {
        variables.put(name, type);
    }

    public void defineFunction(String name, Type returnType, List<Type> paramTypes) {
        variables.put(name, returnType);
        functionSignatures.put(name, paramTypes);
    }

    // Needed for usages of variables
    public Type resolve(String name) {
        if (variables.containsKey(name)) {
            return variables.get(name);
        }
        if (parent != null) {
            return parent.resolve(name);
        }
        return null;
    }

    // Needed for declarations of variables
    public boolean isDefinedLocally(String name) {
        return variables.containsKey(name);
    }

    public List<Type> resolveParameters(String name) {
        if (functionSignatures.containsKey(name)) {
            return functionSignatures.get(name);
        }
        if (parent != null) {
            return parent.resolveParameters(name);
        }
        return Collections.emptyList();
    }
}
