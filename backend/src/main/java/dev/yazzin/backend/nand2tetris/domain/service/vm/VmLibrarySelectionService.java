package dev.yazzin.backend.nand2tetris.domain.service.vm;

import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import java.util.*;

/** Includes the OS functions needed by startup and submitted code so assembly can fit in ROM. */
public final class VmLibrarySelectionService {
    /** Selects library functions needed by project modules and startup. */
    public List<VmModule> selectRequiredLibraryFunctions(VmProgram program, boolean includeBootstrap) {
        Map<String, List<VmInstruction>> libraryFunctionBodies = indexLibraryFunctions(program.libraryModules());
        Set<String> processedFunctionNames =
                findReachableFunctionNames(program.projectModules(), libraryFunctionBodies, includeBootstrap);
        // Project calls can also target project functions, which are not selected from the library.
        Set<String> requiredLibraryFunctionNames = new HashSet<>(processedFunctionNames);
        requiredLibraryFunctionNames.retainAll(libraryFunctionBodies.keySet());
        return selectLibraryModules(program.libraryModules(), requiredLibraryFunctionNames);
    }

    /** Follows project and startup calls through the indexed library functions. */
    private Set<String> findReachableFunctionNames(
            List<RenderedVmModule> projectModules,
            Map<String, List<VmInstruction>> libraryFunctionBodies,
            boolean includeBootstrap) {
        Set<String> processedFunctionNames = new HashSet<>();
        Deque<String> pendingFunctionNames = new ArrayDeque<>();
        // Startup needs OS initialization. Standalone classes only need their called functions.
        if (includeBootstrap) {
            pendingFunctionNames.addLast("Sys.init");
        }
        // Calls from every project function are starting points for library dependency discovery.
        for (RenderedVmModule module : projectModules) {
            enqueueCalledFunctionNames(module.module().instructions(), pendingFunctionNames);
        }
        while (!pendingFunctionNames.isEmpty()) {
            String functionName = pendingFunctionNames.removeFirst();
            if (!processedFunctionNames.add(functionName)) {
                continue;
            }
            // Queue calls within the library function to include its dependencies.
            enqueueCalledFunctionNames(
                    libraryFunctionBodies.getOrDefault(functionName, List.of()), pendingFunctionNames);
        }
        return processedFunctionNames;
    }

    /** Keeps each library module containing at least one required function. */
    private List<VmModule> selectLibraryModules(
            List<RenderedVmModule> libraryModules, Set<String> requiredLibraryFunctionNames) {
        List<VmModule> selectedLibraryModules = new ArrayList<>();
        for (RenderedVmModule module : libraryModules) {
            List<VmInstruction> selectedInstructions =
                    selectRequiredFunctionInstructions(module, requiredLibraryFunctionNames);
            if (selectedInstructions.isEmpty()) {
                continue;
            }
            selectedLibraryModules.add(new VmModule(module.module().moduleName(), selectedInstructions));
        }
        return selectedLibraryModules;
    }

    /** Indexes function bodies without cloning instruction objects or changing their order. */
    private Map<String, List<VmInstruction>> indexLibraryFunctions(List<RenderedVmModule> libraryModules) {
        Map<String, List<VmInstruction>> libraryFunctionBodies = new HashMap<>();
        for (RenderedVmModule module : libraryModules) {
            indexLibraryModuleFunctions(module, libraryFunctionBodies);
        }
        return libraryFunctionBodies;
    }

    /** Each stored OS module consists of function declarations followed by their bodies. */
    private void indexLibraryModuleFunctions(
            RenderedVmModule module, Map<String, List<VmInstruction>> libraryFunctionBodies) {
        List<VmInstruction> functionBody = new ArrayList<>();
        for (VmInstruction instruction : module.module().instructions()) {
            if (instruction instanceof VmInstruction.Function function) {
                functionBody = startFunctionBody(function.functionName(), libraryFunctionBodies);
            }
            functionBody.add(instruction);
        }
    }

    /** Reserves a unique function name for its declaration and all instructions up to the next function. */
    private List<VmInstruction> startFunctionBody(
            String functionName, Map<String, List<VmInstruction>> libraryFunctionBodies) {
        List<VmInstruction> functionBody = new ArrayList<>();
        if (libraryFunctionBodies.putIfAbsent(functionName, functionBody) != null) {
            throw new IllegalArgumentException("Duplicate library function: " + functionName);
        }
        return functionBody;
    }

    /** Queues called function names for dependency discovery. */
    private void enqueueCalledFunctionNames(List<VmInstruction> instructions, Deque<String> pendingFunctionNames) {
        for (VmInstruction instruction : instructions) {
            if (instruction instanceof VmInstruction.Call call) {
                pendingFunctionNames.addLast(call.functionName());
            }
        }
    }

    /** Retains complete needed functions in their original module and static namespace. */
    private List<VmInstruction> selectRequiredFunctionInstructions(
            RenderedVmModule module, Set<String> requiredLibraryFunctionNames) {
        List<VmInstruction> selectedInstructions = new ArrayList<>();
        boolean includeFunction = false;
        for (VmInstruction instruction : module.module().instructions()) {
            if (instruction instanceof VmInstruction.Function function) {
                includeFunction = requiredLibraryFunctionNames.contains(function.functionName());
            }
            if (includeFunction) {
                selectedInstructions.add(instruction);
            }
        }
        return selectedInstructions;
    }
}
