package dev.yazzin.backend.nand2tetris.domain.compiler.jack.analysis.semantics.symbols;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.SubroutineSymbol;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/**
 * Retains class scopes, subroutine signatures and local scopes for semantic checks and AST
 * building.
 */
public final class JackProgramSymbolTable {
    private final Map<String, JackClassScope> classScopesByName = new HashMap<>();
    private final Map<String, SubroutineSymbol> subroutinesByQualifiedName = new HashMap<>();
    private final Map<String, JackSubroutineScope> subroutineScopesByQualifiedName = new HashMap<>();

    /** Gives every compilation independent user and library declarations. */
    public JackProgramSymbolTable() {}

    /** Registers a user class before signatures and bodies need its scope. */
    public JackClassScope declareClass(String className) {
        JackClassScope classScope = new JackClassScope();
        classScopesByName.put(className, classScope);
        return classScope;
    }

    /** Retains the signature shared by declarations and resolved calls. */
    public void declareSubroutine(SubroutineSymbol signature) {
        subroutinesByQualifiedName.put(signature.qualifiedName(), signature);
    }

    /**
     * Adds OS signatures only for classes not supplied by the program, allowing complete OS
     * replacements.
     */
    public void includeStandardLibrary() {
        Set<String> userClasses = Set.copyOf(classScopesByName.keySet());
        for (SubroutineSymbol signature : JackStandardLibrary.subroutines()) {
            if (userClasses.contains(signature.className())) {
                continue;
            }
            classScopesByName.computeIfAbsent(signature.className(), name -> new JackClassScope());
            subroutinesByQualifiedName.put(signature.qualifiedName(), signature);
        }
    }

    /** Distinguishes missing classes from missing subroutines within a known class. */
    public boolean containsClass(String name) {
        return classScopesByName.containsKey(name);
    }

    /** Checks duplicate subroutines before their first signature can be replaced. */
    public boolean containsSubroutine(String qualifiedName) {
        return subroutinesByQualifiedName.containsKey(qualifiedName);
    }

    /** Retrieves class storage declarations without exposing mutable maps. */
    public JackClassScope classScope(String className) {
        return classScopesByName.get(className);
    }

    /** Reuses the same signature at declarations and calls. */
    public SubroutineSymbol resolveSubroutine(String qualifiedName) {
        return subroutinesByQualifiedName.get(qualifiedName);
    }

    /**
     * Keeps duplicate bodies isolated for diagnostics and retains the first valid declaration's
     * scope.
     */
    public JackSubroutineScope createSubroutineScope(String className, String name, SubroutineKind kind) {
        JackSubroutineScope scope = new JackSubroutineScope(classScopesByName.get(className), kind);
        String qualifiedName = className + "." + name;
        if (subroutineScopesByQualifiedName.containsKey(qualifiedName)) {
            return scope;
        }
        subroutineScopesByQualifiedName.put(qualifiedName, scope);
        return scope;
    }

    /** Retrieves the parameter and local declarations retained during semantic checking. */
    public JackSubroutineScope subroutineScope(String qualifiedName) {
        return subroutineScopesByQualifiedName.get(qualifiedName);
    }
}
