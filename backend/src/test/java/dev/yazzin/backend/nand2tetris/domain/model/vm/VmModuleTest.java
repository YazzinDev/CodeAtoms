package dev.yazzin.backend.nand2tetris.domain.model.vm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import dev.yazzin.backend.support.vm.VmModuleTestFactory;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("Named VM module invariants")
class VmModuleTest {
    @Test
    @DisplayName("Modules copy their ordered instruction list and expose an immutable snapshot")
    void freezesInstructions() {
        // Arrange
        VmModule reference = VmModuleTestFactory.referenceModule();
        List<VmInstruction> instructions = new ArrayList<>(reference.instructions());

        // Act
        VmModule module = new VmModule(reference.moduleName(), instructions);
        instructions.clear();

        Throwable instructionsMutationFailure =
                catchThrowable(() -> module.instructions().clear());

        // Assert
        assertThat(module.moduleName()).isEqualTo("Main");
        assertThat(module.instructions()).containsExactlyElementsOf(reference.instructions());
        assertThat(instructionsMutationFailure).isInstanceOf(UnsupportedOperationException.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "  "})
    @DisplayName("Module names cannot be blank")
    void rejectsBlankModuleNames(String moduleName) {
        // Arrange
        List<VmInstruction> instructions = List.of();

        // Act
        Throwable failure = catchThrowable(() -> new VmModule(moduleName, instructions));

        // Assert
        assertThat(failure).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Module instruction lists cannot contain null entries")
    void rejectsMissingInstructions() {
        // Arrange
        List<VmInstruction> instructions = new ArrayList<>();
        instructions.add(null);

        // Act
        Throwable failure = catchThrowable(() -> new VmModule("Main", instructions));

        // Assert
        assertThat(failure).isInstanceOf(NullPointerException.class);
    }
}
