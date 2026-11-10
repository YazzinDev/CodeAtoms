package dev.yazzin.backend.nand2tetris.domain.model.jack.symbol;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("SubroutineSymbol parameter type ownership")
class SubroutineSymbolTest {
    @Test
    @DisplayName("Subroutine symbols copy parameter types and expose an immutable list")
    void protectsParameterTypes() {
        // Arrange
        JackType element = JackType.INT;
        List<JackType> inputs = new ArrayList<>(List.of(element));
        SubroutineSymbol symbol = new SubroutineSymbol("Main", "value", SubroutineKind.FUNCTION, JackType.INT, inputs);

        // Act
        inputs.clear();
        Throwable mutationFailure = catchThrowable(() -> symbol.parameterTypes().clear());

        // Assert
        assertThat(symbol.parameterTypes()).containsExactly(element);
        assertThat(mutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }
}
