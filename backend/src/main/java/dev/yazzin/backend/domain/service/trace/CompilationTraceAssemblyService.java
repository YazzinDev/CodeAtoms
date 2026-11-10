package dev.yazzin.backend.domain.service.trace;

import dev.yazzin.backend.domain.model.compiler.ast.nodes.ClassNode;
import dev.yazzin.backend.domain.model.compiler.binary.BinaryCompilationResult;
import dev.yazzin.backend.domain.model.compiler.jack.JackCompilationStages;
import dev.yazzin.backend.domain.model.compiler.jack.RenderedJackClass;
import dev.yazzin.backend.domain.model.compiler.optimization.AstOptimizationStep;
import dev.yazzin.backend.domain.model.compiler.source.SourceDocument;
import dev.yazzin.backend.domain.model.compiler.vm.RenderedVmModule;
import dev.yazzin.backend.domain.model.trace.CompilationTrace;
import dev.yazzin.backend.domain.model.trace.OptimizationStep;
import dev.yazzin.backend.domain.model.trace.relation.RelationId;
import dev.yazzin.backend.domain.model.trace.representation.*;
import dev.yazzin.backend.domain.observation.trace.*;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/**
 * Builds a CompilationTrace from the compiler output and collected fragments and relations.
 * Each submitted JACK file gets JACK, AST and VM representations, plus changed optimization states.
 * The trace includes OS and bootstrap VM when needed.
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

    /** Returns a CompilationTrace with the available compiler representations and their relations. */
    public CompilationTrace assemble(CollectedCompilation collectedCompilation) {
        // JACK, AST, optimized states and project VM
        List<Representation> sourceRepresentations = projectSourceRepresentations(collectedCompilation);
        int vmSequenceNumber = findProjectVmSequenceNumber(sourceRepresentations);

        // OS and bootstrap VM
        List<Representation> supportVmRepresentations =
                projectOsAndBootstrapVmRepresentations(collectedCompilation, vmSequenceNumber);

        // HACK
        Representation hackRepresentation =
                hackRepresentationProjectionService.project(collectedCompilation, vmSequenceNumber + 1);

        // BINARY
        Optional<Representation> binaryRepresentation = switch (collectedCompilation.binaryResult()) {
            case BinaryCompilationResult.Success success ->
                Optional.of(binaryRepresentationProjectionService.project(
                        success.binaryProgram(),
                        collectedCompilation.observations(),
                        hackRepresentation.sequenceNumber() + 1));
            case BinaryCompilationResult.RomLimitExceeded ignored -> Optional.empty();
        };

        // Complete trace
        List<Representation> representations = assembleRepresentations(
                sourceRepresentations, supportVmRepresentations, hackRepresentation, binaryRepresentation);
        return new CompilationTrace(
                representations,
                collectedCompilation.observations().relations(),
                projectOptimizationSteps(collectedCompilation));
    }

    /** Connects optimizer history to the exact projected states and observed transformation relations. */
    private List<OptimizationStep> projectOptimizationSteps(CollectedCompilation collectedCompilation) {
        List<OptimizationStep> optimizationSteps = new ArrayList<>();

        // Each source has its own next optimized state index, starting at zero.
        Map<Integer, Integer> nextOptimizationStateIndexBySourceIndex = new HashMap<>();

        // Match relations by the exact optimizer step observed during compilation.
        Map<AstOptimizationStep, RelationId> relationIdByStep = indexOptimizationRelations(collectedCompilation);
        for (AstOptimizationStep step :
                collectedCompilation.astOptimizationResult().steps()) {
            // Match the optimized class to its submitted source file.
            int sourceIndex = findOptimizationSourceIndex(collectedCompilation, step);

            // Use the next state index for this source to link consecutive AST and JACK views.
            int stateIndex = nextOptimizationStateIndexBySourceIndex.getOrDefault(sourceIndex, 0);

            // A missing relation would leave the step disconnected from its AST change.
            RelationId relationId = relationIdByStep.get(step);
            if (relationId == null) {
                throw new IllegalStateException("Optimization step has no observed relation");
            }
            // Add the step with its source, before and after states, and observed relation.
            optimizationSteps.add(
                    projectOptimizationStep(collectedCompilation, step, sourceIndex, stateIndex, relationId));

            // The next step for this source starts from the state just projected.
            nextOptimizationStateIndexBySourceIndex.put(sourceIndex, stateIndex + 1);
        }
        return List.copyOf(optimizationSteps);
    }

    /** Matches each observed relation to the exact optimizer step that produced it. */
    private Map<AstOptimizationStep, RelationId> indexOptimizationRelations(CollectedCompilation collectedCompilation) {
        // Object identity keeps equal-looking steps from sharing a relation.
        Map<AstOptimizationStep, RelationId> relationIdByStep = new IdentityHashMap<>();
        for (ObservedOptimizationRelation observation :
                collectedCompilation.observations().optimizationRelations()) {
            relationIdByStep.putIfAbsent(observation.optimizationStep(), observation.relationId());
        }
        return relationIdByStep;
    }

    /** Resolves the submitted source from the optimizer's class identity. */
    private int findOptimizationSourceIndex(CollectedCompilation collectedCompilation, AstOptimizationStep step) {
        List<ClassNode> originalClasses = collectedCompilation.originalJackAst().classes();
        for (int sourceIndex = 0; sourceIndex < originalClasses.size(); sourceIndex++) {
            if (originalClasses
                    .get(sourceIndex)
                    .name()
                    .equals(step.originalClassNode().name())) {
                return sourceIndex;
            }
        }
        throw new IllegalStateException("Optimization step has no submitted source");
    }

    /** The first step starts at original JACK and AST, later steps start at the preceding state. */
    private OptimizationStep projectOptimizationStep(
            CollectedCompilation collectedCompilation,
            AstOptimizationStep step,
            int sourceIndex,
            int stateIndex,
            RelationId relationId) {
        RepresentationId beforeAst = stateIndex == 0
                ? sourceRepresentationId(JackCompilationStages.AST, sourceIndex)
                : optimizationRepresentationId(JackCompilationStages.OPTIMIZED_AST, sourceIndex, stateIndex - 1);
        RepresentationId beforeJack = stateIndex == 0
                ? sourceRepresentationId(JackCompilationStages.JACK, sourceIndex)
                : optimizationRepresentationId(JackCompilationStages.OPTIMIZED_JACK, sourceIndex, stateIndex - 1);
        return new OptimizationStep(
                step.rule(),
                step.explanation(),
                collectedCompilation.sourceDocuments().get(sourceIndex).sourceFileName(),
                List.of(beforeJack, beforeAst),
                List.of(
                        optimizationRepresentationId(JackCompilationStages.OPTIMIZED_JACK, sourceIndex, stateIndex),
                        optimizationRepresentationId(JackCompilationStages.OPTIMIZED_AST, sourceIndex, stateIndex)),
                relationId);
    }

    /** Keeps source, support VM and machine representations in their established trace order. */
    private List<Representation> assembleRepresentations(
            List<Representation> sourceRepresentations,
            List<Representation> supportVmRepresentations,
            Representation hackRepresentation,
            Optional<Representation> binaryRepresentation) {
        List<Representation> representations = new ArrayList<>(sourceRepresentations);
        Set<String> sourceNames = new LinkedHashSet<>();
        sourceRepresentations.forEach(representation -> sourceNames.addAll(representation.sources()));
        for (Representation support : supportVmRepresentations) {
            String supportId = support.id().value();
            String sourceName = supportId.equals("VM_BOOTSTRAP") ? "Bootstrap" : supportId.substring(6) + " (OS)";
            while (sourceNames.contains(sourceName)) {
                sourceName += " (support)";
            }
            sourceNames.add(sourceName);
            representations.add(support.withSources(List.of(sourceName)));
        }
        List<String> sharedSources = List.copyOf(sourceNames);
        representations.add(hackRepresentation.withSources(sharedSources));
        binaryRepresentation
                .map(representation -> representation.withSources(sharedSources))
                .ifPresent(representations::add);
        return List.copyOf(representations);
    }

    /** Groups each file's source, optimization states and VM representations in input-file order. */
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
        ClassNode optimizedClassNode =
                collectedCompilation.astOptimizationResult().finalClassNodes().get(sourceIndex);
        RenderedVmModule renderedVmModule = findClassVmModule(
                optimizedClassNode, collectedCompilation.preparedVmProgram().modules());
        CompilationObservations observations = collectedCompilation.observations();

        // JACK
        Representation jackRepresentation = jackRepresentationProjectionService.project(
                sourceDocument,
                sourceRepresentationId(JackCompilationStages.JACK, sourceIndex),
                observations.jackSourceFragments());

        // AST
        Representation astRepresentation = astRepresentationProjectionService.project(
                originalClassNode,
                sourceDocument,
                sourceRepresentationId(JackCompilationStages.AST, sourceIndex),
                JackCompilationStages.AST,
                "AST",
                1,
                observations.astFragments());

        // OPTIMIZED_AST and OPTIMIZED_JACK
        List<Representation> optimizedRepresentations = projectOptimizedRepresentations(
                collectedCompilation, sourceIndex, originalClassNode, astRepresentation.sequenceNumber());

        // VM
        int lastAstSequenceNumber = optimizedRepresentations.isEmpty()
                ? astRepresentation.sequenceNumber()
                : optimizedRepresentations.getLast().sequenceNumber();
        int vmSequenceNumber = lastAstSequenceNumber + 1;
        Representation vmRepresentation = vmRepresentationProjectionService.project(
                renderedVmModule,
                sourceDocument,
                sourceRepresentationId(JackCompilationStages.VM, sourceIndex),
                vmSequenceNumber,
                observations);

        List<Representation> sourceRepresentations = new ArrayList<>(List.of(jackRepresentation, astRepresentation));
        sourceRepresentations.addAll(optimizedRepresentations);
        sourceRepresentations.add(vmRepresentation);
        return List.copyOf(sourceRepresentations);
    }

    /** Projects each class state as a matching AST and JACK pair before the final state feeds VM. */
    private List<Representation> projectOptimizedRepresentations(
            CollectedCompilation collectedCompilation,
            int sourceIndex,
            ClassNode originalClassNode,
            int originalAstSequenceNumber) {
        SourceDocument sourceDocument = collectedCompilation.sourceDocuments().get(sourceIndex);
        CompilationObservations observations = collectedCompilation.observations();

        // Only actual changes produce optimized AST and JACK representations.
        List<ClassNode> optimizedStates = selectOptimizedClassStates(collectedCompilation, originalClassNode);
        List<Representation> optimizedRepresentations = new ArrayList<>();
        for (int stateIndex = 0; stateIndex < optimizedStates.size(); stateIndex++) {
            ClassNode classNodeToProject = optimizedStates.get(stateIndex);

            // Optimized states follow the original AST in the source's sequence.
            int sequenceNumber = originalAstSequenceNumber + stateIndex + 1;

            // Match the rendered JACK text to this exact AST state.
            RenderedJackClass renderedOptimizedJack =
                    findRenderedOptimizedJack(classNodeToProject, collectedCompilation.renderedOptimizedJackClasses());

            // OPTIMIZED_AST
            Representation optimizedAstRepresentation = astRepresentationProjectionService.project(
                    classNodeToProject,
                    sourceDocument,
                    optimizationRepresentationId(JackCompilationStages.OPTIMIZED_AST, sourceIndex, stateIndex),
                    JackCompilationStages.OPTIMIZED_AST,
                    "Optimized AST",
                    sequenceNumber,
                    observations.optimizedAstFragmentsFor(classNodeToProject));

            // OPTIMIZED_JACK
            Representation optimizedJackRepresentation = optimizedJackRepresentationProjectionService.project(
                    renderedOptimizedJack,
                    sourceDocument,
                    optimizationRepresentationId(JackCompilationStages.OPTIMIZED_JACK, sourceIndex, stateIndex),
                    sequenceNumber,
                    observations.optimizedJackFragments());

            // Both views describe the same state and therefore share a sequence number.
            optimizedRepresentations.add(optimizedAstRepresentation);
            optimizedRepresentations.add(optimizedJackRepresentation);
        }
        return List.copyOf(optimizedRepresentations);
    }

    /** Selects the states produced by optimization steps for this class. */
    private List<ClassNode> selectOptimizedClassStates(
            CollectedCompilation collectedCompilation, ClassNode originalClassNode) {
        return collectedCompilation.astOptimizationResult().steps().stream()
                .filter(step -> step.originalClassNode().name().equals(originalClassNode.name()))
                .map(AstOptimizationStep::optimizedClassNode)
                .toList();
    }

    /** Matches the exact AST snapshot so equal nodes in different states use the correct JACK ranges. */
    private RenderedJackClass findRenderedOptimizedJack(
            ClassNode classNodeToProject, List<RenderedJackClass> renderedOptimizedJackClasses) {
        return renderedOptimizedJackClasses.stream()
                .filter(renderedJackClass -> renderedJackClass.renderedClassNode() == classNodeToProject)
                .findFirst()
                .orElseThrow();
    }

    /** Distinguishes each state while preserving the existing identifier for the first state. */
    private RepresentationId optimizationRepresentationId(String stage, int sourceIndex, int stateIndex) {
        String suffix = stateIndex == 0 ? "" : "_" + stateIndex;
        return new RepresentationId(stage + "_" + sourceIndex + suffix);
    }

    /** The source index keeps representation IDs unique even when filenames differ from class names. */
    private RepresentationId sourceRepresentationId(String stage, int sourceIndex) {
        return new RepresentationId(stage + "_" + sourceIndex);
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
                .filter(representation -> JackCompilationStages.VM.equals(representation.stage()))
                .mapToInt(Representation::sequenceNumber)
                .max()
                .orElseThrow();
    }

    /** Returns VM representations for OS and bootstrap code, excluding VM output from submitted JACK files. */
    private List<Representation> projectOsAndBootstrapVmRepresentations(
            CollectedCompilation collectedCompilation, int vmSequenceNumber) {
        Set<String> sourceModuleNames = collectSourceModuleNames(
                collectedCompilation.astOptimizationResult().finalClassNodes());
        List<Representation> supportVmRepresentations = new ArrayList<>();
        for (RenderedVmModule renderedVmModule :
                collectedCompilation.preparedVmProgram().modules()) {
            // Skip VM output from submitted JACK files because their representations are already included.
            if (sourceModuleNames.contains(renderedVmModule.module().moduleName())) {
                continue;
            }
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
