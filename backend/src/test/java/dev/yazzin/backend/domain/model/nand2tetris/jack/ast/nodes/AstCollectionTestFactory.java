package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.JackType;
import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.SubroutineKind;
import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.SubroutineSymbol;
import java.util.List;

/** Supplies AST constructor inputs for collection ownership tests. */
final class AstCollectionTestFactory {
    private AstCollectionTestFactory() {}

    /** Supplies a void function symbol for collection ownership checks. */
    static SubroutineSymbol functionSymbol() {
        return new SubroutineSymbol("Main", "main", SubroutineKind.FUNCTION, JackType.VOID, List.of());
    }
}
