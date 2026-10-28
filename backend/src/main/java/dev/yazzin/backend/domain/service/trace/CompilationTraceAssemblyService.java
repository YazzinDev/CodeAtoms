package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.observation.trace.*;
import java.util.ArrayList;
import java.util.List;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Combines one program's observed fragments into separate representations for each input file. */
@RequiredArgsConstructor
public final class CompilationTraceAssemblyService {
    @NonNull
    private final JackRepresentationProjectionService jackProjection;

    @NonNull
    private final AstRepresentationProjectionService astProjection;

    @NonNull
    private final VmRepresentationProjectionService vmProjection;

    @NonNull
    private final HackRepresentationProjectionService hackProjection;

    @NonNull
    private final BinaryRepresentationProjectionService binaryProjection;

    /** Uses the compiler's input order to retain actual filenames, independently of class names. */
    public CompilationTrace assemble(
            List<SourceDocument> sources,
            List<ClassNode> classes,
            List<RenderedVmModule> vmModules,
            CollectedCompilation collected) {
        if (sources.size() != classes.size()) {
            throw new IllegalStateException("Compilation must contain one class per source");
        }
        TraceRelationBuilder relations = new TraceRelationBuilder(collected.relations());
        List<Representation> representations = new ArrayList<>();
        for (int sourceIndex = 0; sourceIndex < sources.size(); sourceIndex++) {
            SourceDocument source = sources.get(sourceIndex);
            List<Representation> fileRepresentations =
                    projectFile(source, sourceIndex, classes, vmModules, collected, relations);
            representations.addAll(fileRepresentations);
        }
        appendSharedRepresentations(classes, collected, representations);
        if (collected.binaryProgram().isPresent()) {
            Representation binary = binaryProjection.project(collected);
            representations.add(binary);
        }
        return new CompilationTrace(representations, relations.relations());
    }

    /** Appends OS and startup VM without file ownership, followed by shared assembly. */
    private void appendSharedRepresentations(
            List<ClassNode> classes, CollectedCompilation collected, List<Representation> representations) {
        if (collected.hackProgram().isEmpty()) return;
        List<String> projectNames = classes.stream().map(ClassNode::name).toList();
        for (RenderedVmModule module : collected.renderedModules()) {
            if (projectNames.contains(module.module().moduleName())) continue;
            Representation supportingVm = projectSupportingVm(module, collected);
            representations.add(supportingVm);
        }
        Representation hack = hackProjection.project(collected);
        representations.add(hack);
    }

    /** The observed bootstrap is separate from OS modules even though neither has JACK source. */
    private Representation projectSupportingVm(RenderedVmModule module, CollectedCompilation collected) {
        boolean isBootstrap = collected
                .vmBootstrap()
                .map(bootstrap -> bootstrap.module().module() == module.module())
                .orElse(false);
        if (isBootstrap) return hackProjection.projectBootstrap(module, collected);
        return hackProjection.projectLibrary(module, collected);
    }

    /** Builds JACK, AST and VM for one file. Each projection uses its fixed sequence number. */
    private List<Representation> projectFile(
            SourceDocument source,
            int sourceIndex,
            List<ClassNode> classes,
            List<RenderedVmModule> vmModules,
            CollectedCompilation collected,
            TraceRelationBuilder relations) {
        ClassNode classNode = classes.get(sourceIndex);
        // Class names identify project modules among bootstrap and library modules.
        // Source order still determines the original filename and representation IDs.
        RenderedVmModule vmModule = vmModules.stream()
                .filter(module -> module.module().moduleName().equals(classNode.name()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Missing VM module for class " + classNode.name()));
        // The file index keeps IDs unique. It does not change the sequence numbers 0, 1 and 2.
        RepresentationId jackId = new RepresentationId("JACK_" + sourceIndex);
        RepresentationId astId = new RepresentationId("AST_" + sourceIndex);
        RepresentationId vmId = new RepresentationId("VM_" + sourceIndex);
        Representation jack = jackProjection.project(source, jackId, collected.jackSourceFragments());
        Representation ast = astProjection.project(classNode, source, astId, collected.astFragments(), relations);
        Representation vm = vmProjection.project(vmModule, ast, vmId, collected, relations);
        return List.of(jack, ast, vm);
    }
}
