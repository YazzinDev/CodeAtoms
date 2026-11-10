package dev.yazzin.backend.domain.model.nand2tetris.jack.ast.nodes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.JackType;
import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.VariableKind;
import dev.yazzin.backend.domain.model.nand2tetris.jack.symbol.VariableSymbol;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("ClassNode variable and subroutine ownership")
class ClassNodeTest {
    @Test
    @DisplayName("Classes copy variable declarations and expose an immutable list")
    void protectsClassDeclarations() {
        // Arrange
        VariableDeclarationNode element =
                new VariableDeclarationNode(new VariableSymbol("count", JackType.INT, VariableKind.STATIC, 0));
        List<VariableDeclarationNode> inputs = new ArrayList<>(List.of(element));
        ClassNode owner = new ClassNode("Main", inputs, List.of());

        // Act
        inputs.clear();
        Throwable mutationFailure =
                catchThrowable(() -> owner.classDeclarations().clear());

        // Assert
        assertThat(owner.classDeclarations()).containsExactly(element);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Classes copy subroutines and expose an immutable list")
    void protectsSubroutines() {
        // Arrange
        SubroutineNode element = new SubroutineNode(
                AstCollectionTestFactory.functionSymbol(), List.of(), List.of(), new StatementBlockNode(List.of()));
        List<SubroutineNode> inputs = new ArrayList<>(List.of(element));
        ClassNode owner = new ClassNode("Main", List.of(), inputs);

        // Act
        inputs.clear();
        Throwable mutationFailure = catchThrowable(() -> owner.subroutines().clear());

        // Assert
        assertThat(owner.subroutines()).containsExactly(element);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
