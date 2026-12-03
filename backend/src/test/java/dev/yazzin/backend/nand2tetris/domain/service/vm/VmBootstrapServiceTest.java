package dev.yazzin.backend.nand2tetris.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("VM startup preparation")
class VmBootstrapServiceTest {
    private final VmBootstrapService service = new VmBootstrapService(new VmTextRenderingService());

    @Test
    @DisplayName("Startup initializes the OS and loops when initialization returns")
    void preparesStartupInstructions() {
        // Arrange
        VmProgram program = new VmProgram(List.of(), List.of());

        // Act
        VmBootstrap bootstrap = service.createVmBootstrap(program);

        // Assert
        assertThat(VmBootstrap.INITIAL_STACK_POINTER).isEqualTo(256);
        assertThat(bootstrap.module().module().instructions())
                .containsExactly(
                        new VmInstruction.Call("Sys.init", 0),
                        new VmInstruction.Label("BOOTSTRAP_END_0"),
                        new VmInstruction.Goto("BOOTSTRAP_END_0"));
        assertThat(bootstrap.module().text()).isEqualTo("call Sys.init 0\nlabel BOOTSTRAP_END_0\ngoto BOOTSTRAP_END_0");
    }

    @Test
    @DisplayName("Startup names avoid project modules, labels and functions on every run")
    void avoidsProgramNames() {
        // Arrange
        VmModule module = new VmModule(
                "Bootstrap_0",
                List.of(new VmInstruction.Label("BOOTSTRAP_END_0"), new VmInstruction.Function("BOOTSTRAP_END_1", 0)));
        RenderedVmModule rendered = new RenderedVmModule(module, "");
        VmProgram program = new VmProgram(List.of(rendered), List.of());

        // Act
        VmBootstrap first = service.createVmBootstrap(program);
        VmBootstrap second = service.createVmBootstrap(program);

        // Assert
        assertThat(first.module().module().moduleName()).isEqualTo("Bootstrap_1");
        assertThat(first.module().text()).isEqualTo("call Sys.init 0\nlabel BOOTSTRAP_END_2\ngoto BOOTSTRAP_END_2");
        assertThat(second).isEqualTo(first);
        assertThat(second.module().module().instructions().getFirst())
                .isNotSameAs(first.module().module().instructions().getFirst());
    }
}
