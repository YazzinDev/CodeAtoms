package dev.yazzin.backend.nand2tetris.domain.compiler.optimization.methods;

import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraph;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowGraphBuilder;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.cfg.ControlFlowPoint;
import dev.yazzin.backend.nand2tetris.domain.compiler.optimization.helper.AstRewriter;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.ClassNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.SubroutineNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes.VariableDeclarationNode;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstOptimizationStep;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.AstRewrite.LocalDeclarationRemoval;
import dev.yazzin.backend.nand2tetris.domain.model.jack.optimization.OptimizationRule;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Removes local declarations without references from checked class ASTs. */
public final class UnusedVariableElimination {
    private final AstRewriter astRewriter = new AstRewriter();

    /** Removes the first unused local declaration so each removal has its own history step. */
    public Optional<AstOptimizationStep> eliminateFirst(ClassNode classNodeToOptimize) {
        for (SubroutineNode subroutine : classNodeToOptimize.subroutines()) {
            Optional<VariableDeclarationNode> unusedDeclaration = findUnusedDeclaration(subroutine);
            if (unusedDeclaration.isPresent()) {
                VariableDeclarationNode declaration = unusedDeclaration.orElseThrow();
                return astRewriter.rewrite(
                        List.of(classNodeToOptimize, subroutine, declaration),
                        OptimizationRule.UNUSED_VARIABLE_ELIMINATION,
                        "Remove the local variable '%s' because no remaining statement reads or writes it."
                                .formatted(declaration.variableSymbol().variableName()),
                        new LocalDeclarationRemoval(declaration));
            }
        }
        return Optional.empty();
    }

    /** Selects the first declared local whose symbol has no reference in the body. */
    private Optional<VariableDeclarationNode> findUnusedDeclaration(SubroutineNode subroutine) {
        if (subroutine.localDeclarations().isEmpty()) {
            return Optional.empty();
        }

        Set<VariableSymbol> referencedLocals = collectReferencedLocals(ControlFlowGraphBuilder.build(subroutine));
        // Return the first fully unreferenced local declaration in source order, or an empty Optional.
        return subroutine.localDeclarations().stream()
                .filter(declaration -> !referencedLocals.contains(declaration.variableSymbol()))
                .findFirst();
    }

    /** Includes all remaining statements because even unreachable statements still refer to declarations. */
    private Set<VariableSymbol> collectReferencedLocals(ControlFlowGraph controlFlowGraph) {
        Set<VariableSymbol> referencedLocals = Collections.newSetFromMap(new IdentityHashMap<>());
        for (ControlFlowPoint controlFlowPoint : controlFlowGraph.points()) {
            referencedLocals.addAll(LivenessAnalysis.findUse(controlFlowPoint));

            // A remaining assignment still needs its declaration.
            // The declaration itself has no CFG point, thus there is no additional def from the declaration itself.
            referencedLocals.addAll(LivenessAnalysis.findDef(controlFlowPoint));
        }
        return referencedLocals;
    }
}
