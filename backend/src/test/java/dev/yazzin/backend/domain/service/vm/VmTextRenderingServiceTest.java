package dev.yazzin.backend.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.domain.model.compiler.vm.VmModule;
import dev.yazzin.backend.support.vm.VmModuleTestFactory;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("VM module text rendering")
class VmTextRenderingServiceTest {
    private final VmTextRenderingService renderingService = new VmTextRenderingService();

    @Test
    @DisplayName("The plan's assignment module renders its seven commands separated by LF")
    void rendersReferenceModule() {
        //Arrange
        VmModule module = VmModuleTestFactory.referenceModule();
        String expected = expectedVmText("/jack-programs/assignment/Main.expected.vm");

        //Act
        String text = renderingService.render(module);

        //Assert
        assertThat(text).isEqualTo(expected);
    }

    @Test
    @DisplayName("Every command family, arithmetic command and memory segment uses exact VM spelling")
    void rendersAllCommands() {
        //Arrange
        VmModule module = VmModuleTestFactory.allCommandsModule();
        String expected = expectedVmText("/vm-text/all-commands.expected.vm");

        //Act
        String text = renderingService.render(module);

        //Assert
        assertThat(text).isEqualTo(expected);
    }

    @Test
    @DisplayName("Cross-class calls render as separate modules without headers or concatenation")
    void rendersSeparateModules() {
        //Arrange
        List<VmModule> modules = VmModuleTestFactory.twoClassModules();
        List<String> expected = List.of(
                expectedVmText("/jack-programs/cross-class-call/Main.expected.vm"),
                expectedVmText("/jack-programs/cross-class-call/Helper.expected.vm"));

        //Act
        List<String> texts = modules.stream().map(renderingService::render).toList();

        //Assert
        assertThat(modules).extracting(VmModule::moduleName).containsExactly("Main", "Helper");
        assertThat(texts).containsExactlyElementsOf(expected);
    }

    @Test
    @DisplayName("An empty module renders no command and no newline")
    void rendersEmptyModule() {
        //Arrange
        VmModule module = new VmModule("Empty", List.of());

        //Act
        String text = renderingService.render(module);

        //Assert
        assertThat(text).isEmpty();
    }

    /** Fixture files end with LF while rendered modules contain separators only between commands. */
    private String expectedVmText(String resource) {
        try (InputStream input = getClass().getResourceAsStream(resource)) {
            assertThat(input).as(resource).isNotNull();
            String fixtureText = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            return fixtureText.endsWith("\n") ? fixtureText.substring(0, fixtureText.length() - 1) : fixtureText;
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }
}
