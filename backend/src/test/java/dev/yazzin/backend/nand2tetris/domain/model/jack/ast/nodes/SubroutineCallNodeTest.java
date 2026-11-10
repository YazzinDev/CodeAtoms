package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("SubroutineCallNode argument ownership")
class SubroutineCallNodeTest {
    @Test
    @DisplayName("Calls copy argument expressions and expose an immutable list")
    void protectsCallArguments() {
        // Arrange
        ExpressionNode element = new IntegerLiteralNode(2);
        List<ExpressionNode> inputs = new ArrayList<>(List.of(element));
        SubroutineCallNode call =
                new SubroutineCallNode(AstCollectionTestFactory.functionSymbol(), Optional.empty(), inputs);

        // Act
        inputs.clear();
        Throwable mutationFailure = catchThrowable(() -> call.arguments().clear());

        // Assert
        assertThat(call.arguments()).containsExactly(element);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
