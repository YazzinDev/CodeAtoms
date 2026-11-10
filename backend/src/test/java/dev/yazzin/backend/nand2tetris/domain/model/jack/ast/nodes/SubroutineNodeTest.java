package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.JackType;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableKind;
import dev.yazzin.backend.nand2tetris.domain.model.jack.symbol.VariableSymbol;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("SubroutineNode parameter and local declaration ownership")
class SubroutineNodeTest {
    @Test
    @DisplayName("Subroutines copy parameter declarations and expose an immutable list")
    void protectsParameters() {
        // Arrange
        VariableDeclarationNode element =
                new VariableDeclarationNode(new VariableSymbol("input", JackType.INT, VariableKind.ARGUMENT, 0));
        List<VariableDeclarationNode> inputs = new ArrayList<>(List.of(element));
        SubroutineNode function = new SubroutineNode(
                AstCollectionTestFactory.functionSymbol(), inputs, List.of(), new StatementBlockNode(List.of()));

        // Act
        inputs.clear();
        Throwable mutationFailure = catchThrowable(() -> function.parameters().clear());

        // Assert
        assertThat(function.parameters()).containsExactly(element);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @Test
    @DisplayName("Subroutines copy local declarations and expose an immutable list")
    void protectsLocalDeclarations() {
        // Arrange
        VariableDeclarationNode element =
                new VariableDeclarationNode(new VariableSymbol("value", JackType.INT, VariableKind.LOCAL, 0));
        List<VariableDeclarationNode> inputs = new ArrayList<>(List.of(element));
        SubroutineNode function = new SubroutineNode(
                AstCollectionTestFactory.functionSymbol(), List.of(), inputs, new StatementBlockNode(List.of()));

        // Act
        inputs.clear();
        Throwable mutationFailure =
                catchThrowable(() -> function.localDeclarations().clear());

        // Assert
        assertThat(function.localDeclarations()).containsExactly(element);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
