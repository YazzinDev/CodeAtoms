package dev.yazzin.backend.nand2tetris.domain.model.jack.ast.nodes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("StatementBlockNode statement ownership")
class StatementBlockNodeTest {
    @Test
    @DisplayName("Blocks copy statements and expose an immutable list")
    void protectsBlockStatements() {
        // Arrange
        StatementNode element = new ReturnStatementNode(Optional.empty());
        List<StatementNode> inputs = new ArrayList<>(List.of(element));
        StatementBlockNode body = new StatementBlockNode(inputs);

        // Act
        inputs.clear();
        Throwable mutationFailure = catchThrowable(() -> body.statements().clear());

        // Assert
        assertThat(body.statements()).containsExactly(element);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
