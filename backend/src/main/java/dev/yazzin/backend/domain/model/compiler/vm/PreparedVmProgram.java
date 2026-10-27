package dev.yazzin.backend.domain.model.compiler.vm;

import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import lombok.NonNull;

/** Selected project and OS modules with optional, fully prepared VM startup. */
public record PreparedVmProgram(
        @NonNull VmProgram program, @NonNull Optional<VmBootstrap> bootstrap) {
    /** Startup instructions must be translated before project and OS functions. */
    public List<RenderedVmModule> modules() {
        return Stream.concat(bootstrap.stream().map(VmBootstrap::module), program.modules().stream())
                .toList();
    }
}
