package dev.yazzin.backend.nand2tetris.domain.service.vm;

import static org.assertj.core.api.Assertions.assertThat;

import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CompilationObservations;
import dev.yazzin.backend.nand2tetris.domain.observation.trace.CompilationTraceObserver;
import dev.yazzin.backend.shared.domain.model.trace.relation.RelationType;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("VM startup preparation and instruction observation")
class VmBootstrapServiceTest {
    private final VmBootstrapService service = new VmBootstrapService(new VmTextRenderingService());

    @Test
    @DisplayName("VM bootstrap records its instructions and text ranges without AST origins")
    void observesPreparedInstructions() {
        // Arrange
        VmProgram program = new VmProgram(List.of(), List.of());
        CompilationTraceObserver observer = new CompilationTraceObserver();

        // Act
        VmBootstrap bootstrap = service.createVmBootstrap(program, observer);
        CompilationObservations collected = observer.assembleCompilationObservations();

        // Assert
        assertThat(VmBootstrap.INITIAL_STACK_POINTER).isEqualTo(256);
        assertThat(bootstrap.module().text()).isEqualTo("call Sys.init 0\nlabel BOOTSTRAP_END_0\ngoto BOOTSTRAP_END_0");
        assertThat(collected.vmBootstrap()).containsSame(bootstrap);
        assertThat(collected.astFragments()).isEmpty();
        assertThat(collected.vmBootstrapRootFragment()).isPresent();
        var bootstrapRootId = collected.vmBootstrapRootFragment().orElseThrow().id();
        assertThat(collected.relations()).hasSize(3).allSatisfy(relation -> {
            assertThat(relation.type()).isEqualTo(RelationType.CONTAINS);
            assertThat(relation.sources()).containsExactly(bootstrapRootId);
        });
        assertThat(collected.vmInstructions()).hasSize(3);
        List<String> commands = List.of("call Sys.init 0", "label BOOTSTRAP_END_0", "goto BOOTSTRAP_END_0");
        for (int index = 0; index < commands.size(); index++) {
            assertThat(collected.vmInstructions().get(index).instruction())
                    .isSameAs(bootstrap.module().module().instructions().get(index));
            int start = collected.vmInstructions().get(index).textSpan().startOffset();
            int end = collected.vmInstructions().get(index).textSpan().endOffset();
            assertThat(bootstrap.module().text().substring(start, end + 1)).isEqualTo(commands.get(index));
        }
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
        VmBootstrap first = service.createVmBootstrap(program, CompilationObserver.NONE);
        VmBootstrap second = service.createVmBootstrap(program, CompilationObserver.NONE);

        // Assert
        assertThat(first.module().module().moduleName()).isEqualTo("Bootstrap_1");
        assertThat(first.module().text()).isEqualTo("call Sys.init 0\nlabel BOOTSTRAP_END_2\ngoto BOOTSTRAP_END_2");
        assertThat(second).isEqualTo(first);
        assertThat(second.module().module().instructions().getFirst())
                .isNotSameAs(first.module().module().instructions().getFirst());
    }
}
