package dev.yazzin.backend.domain.compiler.hack;

import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.*;
import dev.yazzin.backend.domain.service.vm.VmTextRenderingService;
import dev.yazzin.backend.support.compiler.CompiledTestProgram;
import dev.yazzin.backend.support.compiler.CompilerTestFactory;
import java.util.List;
import java.util.stream.IntStream;

/** Builds actual compiler inputs shared by mapping and CPU execution tests. */
final class HackTestPrograms {
    /**
     * Keeps explicitly supplied VM instructions in one module without parsing their own rendering.
     */
    static RenderedVmModule module(String name, VmInstruction... instructions) {
        VmModule module = new VmModule(name, List.of(instructions));
        String text = new VmTextRenderingService().render(module);
        return new RenderedVmModule(module, text);
    }

    /** Compiles real JACK through the production phases for end-to-end CPU checks. */
    static CompiledTestProgram jack(String... sources) {
        List<SourceDocument> documents = IntStream.range(0, sources.length)
                .mapToObj(index -> new SourceDocument("Source" + index + ".jack", sources[index]))
                .toList();
        return CompilerTestFactory.compileVm(documents);
    }
}
