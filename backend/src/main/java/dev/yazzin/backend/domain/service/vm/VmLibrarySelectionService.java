package dev.yazzin.backend.domain.service.vm;

import dev.yazzin.backend.domain.model.compiler.vm.*;
import java.util.*;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;

/** Includes the OS functions needed by startup and submitted code so assembly can fit in ROM. */
@RequiredArgsConstructor
public final class VmLibrarySelectionService {
    @NonNull
    private final VmTextRenderingService vmTextRenderingService;

    /** Keeps project modules and selects the library functions they and startup need. */
    public VmProgram select(VmProgram program, boolean includeBootstrap) {
        Map<String, List<VmInstruction>> functions = indexFunctions(program.libraryModules());
        Set<String> required = findRequiredFunctions(program.projectModules(), functions, includeBootstrap);
        List<RenderedVmModule> libraries = selectLibraryModules(program.libraryModules(), required);
        return new VmProgram(program.projectModules(), libraries);
    }

    /** Follows project and startup calls through the indexed library functions. */
    private Set<String> findRequiredFunctions(
            List<RenderedVmModule> projectModules,
            Map<String, List<VmInstruction>> functions,
            boolean includeBootstrap) {
        Set<String> required = new HashSet<>();
        Deque<String> pending = new ArrayDeque<>();
        // Startup needs OS initialization. Standalone classes only need their called functions.
        if (includeBootstrap) pending.addLast("Sys.init");
        for (RenderedVmModule module : projectModules) addCalls(module.module().instructions(), pending);
        while (!pending.isEmpty()) {
            String function = pending.removeFirst();
            if (!required.add(function)) continue;
            addCalls(functions.getOrDefault(function, List.of()), pending);
        }
        return required;
    }

    /** Renders each library module containing at least one required function. */
    private List<RenderedVmModule> selectLibraryModules(List<RenderedVmModule> libraryModules, Set<String> required) {
        List<RenderedVmModule> libraries = new ArrayList<>();
        for (RenderedVmModule module : libraryModules) {
            List<VmInstruction> instructions = selectInstructions(module, required);
            if (instructions.isEmpty()) continue;
            VmModule selected = new VmModule(module.module().moduleName(), instructions);
            String text = vmTextRenderingService.render(selected);
            RenderedVmModule rendered = new RenderedVmModule(selected, text);
            libraries.add(rendered);
        }
        return libraries;
    }

    /** Indexes function bodies without cloning instruction objects or changing their order. */
    private Map<String, List<VmInstruction>> indexFunctions(List<RenderedVmModule> modules) {
        Map<String, List<VmInstruction>> functions = new HashMap<>();
        for (RenderedVmModule module : modules) indexModule(module, functions);
        return functions;
    }

    /** Each stored OS module consists of function declarations followed by their bodies. */
    private void indexModule(RenderedVmModule module, Map<String, List<VmInstruction>> functions) {
        List<VmInstruction> body = new ArrayList<>();
        for (VmInstruction instruction : module.module().instructions()) {
            if (instruction instanceof VmInstruction.Function function) {
                body = new ArrayList<>();
                if (functions.putIfAbsent(function.functionName(), body) != null) {
                    throw new IllegalArgumentException("Duplicate library function: " + function.functionName());
                }
            }
            body.add(instruction);
        }
    }

    /** Queues direct calls. Recursion is handled by the caller's set of visited function names. */
    private void addCalls(List<VmInstruction> instructions, Deque<String> pending) {
        for (VmInstruction instruction : instructions) {
            if (instruction instanceof VmInstruction.Call call) pending.addLast(call.functionName());
        }
    }

    /** Retains complete needed functions in their original module and static namespace. */
    private List<VmInstruction> selectInstructions(RenderedVmModule module, Set<String> required) {
        List<VmInstruction> selected = new ArrayList<>();
        boolean include = false;
        for (VmInstruction instruction : module.module().instructions()) {
            if (instruction instanceof VmInstruction.Function function)
                include = required.contains(function.functionName());
            if (include) selected.add(instruction);
        }
        return selected;
    }
}
