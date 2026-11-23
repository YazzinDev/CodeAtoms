package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraphBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowPoint;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper.AstRewriter;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.AstNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.SubroutineNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.VariableDeclarationNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite.VariableDeclarationRemoval;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Removes local and static declarations that no remaining statement in the class reads or writes. */
public final class UnusedVariableElimination {
    private final AstRewriter astRewriter = new AstRewriter();

    /** Removes one unused declaration so each removal has its own history step. */
    public Optional<AstOptimizationStep> eliminateFirst(ClassNode classNodeToOptimize) {
        List<VariableDeclarationNode> staticDeclarations = classNodeToOptimize.classDeclarations().stream()
                .filter(declaration -> declaration.variableSymbol().kind() == VariableKind.STATIC)
                .toList();
        Set<VariableSymbol> referencedVariables = Collections.newSetFromMap(new IdentityHashMap<>());

        // A local can only be referenced in its own subroutine.
        for (SubroutineNode subroutine : classNodeToOptimize.subroutines()) {
            if (staticDeclarations.isEmpty() && subroutine.localDeclarations().isEmpty()) {
                continue;
            }
            collectReferencedVariables(subroutine, referencedVariables);
            Optional<VariableDeclarationNode> unusedLocal =
                    firstUnusedDeclaration(subroutine.localDeclarations(), referencedVariables);
            if (unusedLocal.isPresent()) {
                VariableDeclarationNode declaration = unusedLocal.orElseThrow();
                return removeDeclaration(declaration, List.of(classNodeToOptimize, subroutine, declaration));
            }
        }

        // A static can be referenced in any subroutine of the class.
        return firstUnusedDeclaration(staticDeclarations, referencedVariables)
                .flatMap(declaration -> removeDeclaration(declaration, List.of(classNodeToOptimize, declaration)));
    }

    /** Counts references in all remaining statements, including unreachable ones. */
    private void collectReferencedVariables(SubroutineNode subroutine, Set<VariableSymbol> referencedVariables) {
        for (ControlFlowPoint point : ControlFlowGraphBuilder.build(subroutine).points()) {
            referencedVariables.addAll(point.readVariables());
            point.assignedVariable().ifPresent(referencedVariables::add);
        }
    }

    /** Selects the first declaration in source order whose symbol has no reads or writes. */
    private Optional<VariableDeclarationNode> firstUnusedDeclaration(
            List<VariableDeclarationNode> declarations, Set<VariableSymbol> referencedVariables) {
        return declarations.stream()
                .filter(declaration -> !referencedVariables.contains(declaration.variableSymbol()))
                .findFirst();
    }

    /** Records the removed declaration at its original location in the class. */
    private Optional<AstOptimizationStep> removeDeclaration(
            VariableDeclarationNode declaration, List<AstNode> nodePath) {
        VariableSymbol variable = declaration.variableSymbol();
        String storageKind = variable.kind() == VariableKind.STATIC ? "static" : "local";
        return astRewriter.rewrite(
                nodePath,
                OptimizationRule.UNUSED_VARIABLE_ELIMINATION,
                "Remove the %s variable '%s' because no remaining statement reads or writes it."
                        .formatted(storageKind, variable.variableName()),
                new VariableDeclarationRemoval(declaration));
    }
}
