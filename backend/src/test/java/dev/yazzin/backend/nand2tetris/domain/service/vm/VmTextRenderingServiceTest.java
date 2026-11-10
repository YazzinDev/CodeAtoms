package dev.yazzin.backend.nand2tetris.domain.service.vm;

import static dev.yazzin.backend.support.source.CompilerTextFixtures.expectedVmText;
import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.support.vm.VmModuleTestFactory;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("VM module text rendering")
class VmTextRenderingServiceTest {
    private final VmTextRenderingService renderingService = new VmTextRenderingService();

    @Test
    @DisplayName("VM rendering separates the seven assignment commands with LF")
    void rendersReferenceModule() {
        // Arrange
        VmModule module = VmModuleTestFactory.referenceModule();
        String expected = expectedVmText("/jack-programs/assignment/Main.expected.vm");

        // Act
        String text = renderingService.render(module);

        // Assert
        assertThat(text).isEqualTo(expected);
    }

    @Test
    @DisplayName("Every command family, arithmetic command and memory segment uses exact VM spelling")
    void rendersAllCommands() {
        // Arrange
        VmModule module = VmModuleTestFactory.allCommandsModule();
        String expected = expectedVmText("/vm-text/all-commands.expected.vm");

        // Act
        String text = renderingService.render(module);

        // Assert
        assertThat(text).isEqualTo(expected);
    }

    @Test
    @DisplayName("Cross-class calls render as separate modules without headers or concatenation")
    void rendersSeparateModules() {
        // Arrange
        List<VmModule> modules = VmModuleTestFactory.twoClassModules();
        List<String> expected = List.of(
                expectedVmText("/jack-programs/cross-class-call/Main.expected.vm"),
                expectedVmText("/jack-programs/cross-class-call/Helper.expected.vm"));

        // Act
        List<String> texts = modules.stream().map(renderingService::render).toList();

        // Assert
        assertThat(modules).extracting(VmModule::moduleName).containsExactly("Main", "Helper");
        assertThat(texts).containsExactlyElementsOf(expected);
    }

    @Test
    @DisplayName("An empty module renders no command and no newline")
    void rendersEmptyModule() {
        // Arrange
        VmModule module = new VmModule("Empty", List.of());

        // Act
        String text = renderingService.render(module);

        // Assert
        assertThat(text).isEmpty();
    }
}
