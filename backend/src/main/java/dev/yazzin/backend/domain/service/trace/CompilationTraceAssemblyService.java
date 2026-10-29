package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.observation.trace.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/**
 * Builds a CompilationTrace from the compiler output and collected fragments and relations.
 * Each submitted JACK file gets JACK, AST, OPTIMIZED_AST, OPTIMIZED_JACK and VM representations.
 * The trace also includes OS and bootstrap VM when needed, plus Hack and binary for the complete program.
 */
@RequiredArgsConstructor
public final class CompilationTraceAssemblyService {
    @NonNull
    private final JackRepresentationProjectionService jackRepresentationProjectionService;

    @NonNull
    private final AstRepresentationProjectionService astRepresentationProjectionService;

    @NonNull
    private final OptimizedJackRepresentationProjectionService optimizedJackRepresentationProjectionService;

    @NonNull
    private final VmRepresentationProjectionService vmRepresentationProjectionService;

    @NonNull
    private final HackRepresentationProjectionService hackRepresentationProjectionService;

    @NonNull
    private final BinaryRepresentationProjectionService binaryRepresentationProjectionService;

    /** Returns the complete CompilationTrace after compilation succeeds, including VM, Hack and binary output. */
    public CompilationTrace assemble(CollectedCompilation collectedCompilation) {
        // JACK, AST, OPTIMIZED_AST, OPTIMIZED_JACK and VM
        List<Representation> representations = projectSourceRepresentations(collectedCompilation);
        int vmSequenceNumber = findProjectVmSequenceNumber(representations);

        // OS and bootstrap VM
        representations.addAll(projectOsAndBootstrapVmRepresentations(collectedCompilation, vmSequenceNumber));

        // HACK
        representations.add(hackRepresentationProjectionService.project(collectedCompilation, vmSequenceNumber + 1));

        // BINARY
        representations.add(binaryRepresentationProjectionService.project(collectedCompilation, vmSequenceNumber + 2));

        return new CompilationTrace(
                representations, collectedCompilation.observations().relations());
    }

    /** Returns the five representations for each submitted JACK file, grouped in input-file order. */
    private List<Representation> projectSourceRepresentations(CollectedCompilation collectedCompilation) {
        List<Representation> sourceRepresentations = new ArrayList<>();
        for (int sourceIndex = 0;
                sourceIndex < collectedCompilation.sourceDocuments().size();
                sourceIndex++) {
            sourceRepresentations.addAll(projectSourceModuleRepresentations(collectedCompilation, sourceIndex));
        }
        return sourceRepresentations;
    }

    /**
     * Builds one file's representations using the original class for AST and the optimization result for OPTIMIZED_AST.
     * Rendered JACK supplies only the text and node ranges for OPTIMIZED_JACK.
     */
    private List<Representation> projectSourceModuleRepresentations(
            CollectedCompilation collectedCompilation, int sourceIndex) {
        SourceDocument sourceDocument = collectedCompilation.sourceDocuments().get(sourceIndex);
        ClassNode originalClassNode =
                collectedCompilation.originalJackAst().classes().get(sourceIndex);
        ClassNode optimizedClassNode = collectedCompilation
                .astOptimizationResult()
                .optimizedClassNodes()
                .get(sourceIndex);
        RenderedJackClass renderedOptimizedJack =
                collectedCompilation.renderedOptimizedJackClasses().get(sourceIndex);
        RenderedVmModule renderedVmModule = findClassVmModule(
                optimizedClassNode, collectedCompilation.preparedVmProgram().modules());
        CompilationObservations compilationObservations = collectedCompilation.observations();
        Representation jackRepresentation = jackRepresentationProjectionService.project(
                sourceDocument,
                sourceRepresentationId(Stage.JACK, sourceIndex),
                compilationObservations.jackSourceFragments());
        Representation astRepresentation = astRepresentationProjectionService.project(
                originalClassNode,
                sourceDocument,
                sourceRepresentationId(Stage.AST, sourceIndex),
                Stage.AST,
                1,
                compilationObservations.astFragments());
        Representation optimizedAstRepresentation = astRepresentationProjectionService.project(
                optimizedClassNode,
                sourceDocument,
                sourceRepresentationId(Stage.OPTIMIZED_AST, sourceIndex),
                Stage.OPTIMIZED_AST,
                astRepresentation.sequenceNumber() + 1,
                compilationObservations.optimizedAstFragments());
        Representation optimizedJackRepresentation = optimizedJackRepresentationProjectionService.project(
                renderedOptimizedJack,
                sourceDocument,
                sourceRepresentationId(Stage.OPTIMIZED_JACK, sourceIndex),
                optimizedAstRepresentation.sequenceNumber(),
                compilationObservations.optimizedJackFragments());
        Representation vmRepresentation = vmRepresentationProjectionService.project(
                renderedVmModule,
                sourceDocument,
                sourceRepresentationId(Stage.VM, sourceIndex),
                optimizedAstRepresentation.sequenceNumber() + 1,
                compilationObservations);
        return List.of(
                jackRepresentation,
                astRepresentation,
                optimizedAstRepresentation,
                optimizedJackRepresentation,
                vmRepresentation);
    }

    /** The source index keeps representation IDs unique even when filenames differ from class names. */
    private RepresentationId sourceRepresentationId(Stage stage, int sourceIndex) {
        return new RepresentationId(stage.name() + "_" + sourceIndex);
    }

    /** Finds the VM output for a class by its name, which may differ from the submitted filename. */
    private RenderedVmModule findClassVmModule(ClassNode optimizedClassNode, List<RenderedVmModule> renderedVmModules) {
        return renderedVmModules.stream()
                .filter(renderedVmModule ->
                        renderedVmModule.module().moduleName().equals(optimizedClassNode.name()))
                .findFirst()
                .orElseThrow(
                        () -> new IllegalStateException("Missing VM module for class " + optimizedClassNode.name()));
    }

    /** Returns the highest VM sequence number so Hack and binary can be placed after all submitted classes. */
    private int findProjectVmSequenceNumber(List<Representation> sourceRepresentations) {
        return sourceRepresentations.stream()
                .filter(representation -> representation.stage() == Stage.VM)
                .mapToInt(Representation::sequenceNumber)
                .max()
                .orElseThrow();
    }

    /** Returns VM representations for OS and bootstrap code, excluding VM output from submitted JACK files. */
    private List<Representation> projectOsAndBootstrapVmRepresentations(
            CollectedCompilation collectedCompilation, int vmSequenceNumber) {
        Set<String> sourceModuleNames = collectSourceModuleNames(
                collectedCompilation.astOptimizationResult().optimizedClassNodes());
        List<Representation> supportVmRepresentations = new ArrayList<>();
        for (RenderedVmModule renderedVmModule :
                collectedCompilation.preparedVmProgram().modules()) {
            // Skip VM output from submitted JACK files because their representations are already included.
            if (sourceModuleNames.contains(renderedVmModule.module().moduleName())) continue;
            supportVmRepresentations.add(
                    projectOsOrBootstrapVm(renderedVmModule, collectedCompilation.observations(), vmSequenceNumber));
        }
        return supportVmRepresentations;
    }

    /** Returns the submitted class names so their VM output can be separated from OS and bootstrap code. */
    private Set<String> collectSourceModuleNames(List<ClassNode> optimizedClassNodes) {
        return optimizedClassNodes.stream().map(ClassNode::name).collect(Collectors.toSet());
    }

    /** Returns a bootstrap or OS VM representation depending on which code the module contains. */
    private Representation projectOsOrBootstrapVm(
            RenderedVmModule renderedVmModule, CompilationObservations compilationObservations, int vmSequenceNumber) {
        boolean isBootstrapModule = compilationObservations
                .vmBootstrap()
                .map(bootstrap -> bootstrap.module().module() == renderedVmModule.module())
                .orElse(false);
        // Only programs with an entry point contain the separate startup module.
        if (isBootstrapModule) {
            return hackRepresentationProjectionService.projectBootstrap(
                    renderedVmModule, compilationObservations, vmSequenceNumber);
        }
        return hackRepresentationProjectionService.projectLibrary(
                renderedVmModule, compilationObservations, vmSequenceNumber);
    }
}
