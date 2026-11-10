package dev.yazzin.backend.domain.model.nand2tetris.vm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.domain.model.nand2tetris.vm.VmInstruction.*;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("VM instruction operand invariants")
class VmInstructionTest {
    @ParameterizedTest
    @MethodSource("invalidMemoryOperands")
    @DisplayName("Push and pop reject negative indices and out-of-range pointer or temp indices")
    void rejectsInvalidMemoryIndices(VmSegment segment, int index) {
        // Arrange
        String expectedMessage = index < 0 ? "index must not be negative" : "Index exceeds the range";

        // Act
        Throwable pushFailure = catchThrowable(() -> new Push(segment, index));
        Throwable popFailure = catchThrowable(() -> new Pop(segment, index));

        // Assert
        assertThat(pushFailure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining(expectedMessage);
        assertThat(popFailure).isInstanceOf(IllegalArgumentException.class).hasMessageContaining(expectedMessage);
    }

    @Test
    @DisplayName("Push constants must fit in the nonnegative 15-bit constant range")
    void rejectsOversizedConstants() {
        // Arrange
        int invalidConstant = 32768;

        // Act
        Throwable failure = catchThrowable(() -> new Push(VmSegment.CONSTANT, invalidConstant));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Pop cannot write to the constant segment")
    void rejectsConstantWrites() {
        // Arrange
        int validIndex = 0;

        // Act
        Throwable failure = catchThrowable(() -> new Pop(VmSegment.CONSTANT, validIndex));

        // Assert
        assertThat(failure)
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Cannot pop to the constant segment");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "two words", "1invalid"})
    @DisplayName("Labels, jump targets and function names must follow VM symbol syntax")
    void rejectsInvalidSymbols(String name) {
        // Arrange
        int validCount = 0;

        // Act
        Throwable labelFailure = catchThrowable(() -> new Label(name));
        Throwable gotoFailure = catchThrowable(() -> new Goto(name));
        Throwable ifGotoFailure = catchThrowable(() -> new IfGoto(name));
        Throwable functionFailure = catchThrowable(() -> new Function(name, validCount));
        Throwable callFailure = catchThrowable(() -> new Call(name, validCount));

        // Assert
        assertThat(labelFailure).isInstanceOf(IllegalArgumentException.class);
        assertThat(gotoFailure).isInstanceOf(IllegalArgumentException.class);
        assertThat(ifGotoFailure).isInstanceOf(IllegalArgumentException.class);
        assertThat(functionFailure).isInstanceOf(IllegalArgumentException.class);
        assertThat(callFailure).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Function local counts and call argument counts cannot be negative")
    void rejectsNegativeCounts() {
        // Arrange
        String functionName = "Main.compute";
        int invalidCount = -1;

        // Act
        Throwable functionFailure = catchThrowable(() -> new Function(functionName, invalidCount));
        Throwable callFailure = catchThrowable(() -> new Call(functionName, invalidCount));

        // Assert
        assertThat(functionFailure)
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("localCount must not be negative");
        assertThat(callFailure)
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("argumentCount must not be negative");
    }

    private static Stream<Arguments> invalidMemoryOperands() {
        return Stream.of(
                Arguments.of(VmSegment.LOCAL, -1),
                Arguments.of(VmSegment.ARGUMENT, -1),
                Arguments.of(VmSegment.POINTER, 2),
                Arguments.of(VmSegment.TEMP, 8));
    }
}
