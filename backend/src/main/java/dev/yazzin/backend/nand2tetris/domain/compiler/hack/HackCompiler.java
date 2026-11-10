package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import dev.yazzin.backend.nand2tetris.domain.model.hack.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.*;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.*;

/** Applies resource mappings with one shared label counter for the whole compilation. */
public final class HackCompiler {

    /** Creates fresh mapping and symbol state so repeated compilations cannot affect each other. */
    public List<HackInstruction> compile(
            List<RenderedVmModule> modules,
            boolean initializeStack,
            List<VmHackMapping> defaults,
            List<VmHackMapping> replacements,
            CompilationObserver observer) {
        List<MappingTemplate> mappings = prepareMappings(defaults, replacements);
        HackSymbols hackSymbols = new HackSymbols(modules);
        List<HackInstruction> instructions = new ArrayList<>();
        if (initializeStack) {
            List<HackInstruction> stackInitialization = initializeStack();
            instructions.addAll(stackInitialization);
            observer.hackStackInitializationEmitted(stackInitialization);
        }
        for (RenderedVmModule module : modules) {
            translateModule(module, mappings, hackSymbols, instructions, observer);
        }
        return List.copyOf(instructions);
    }

    /** Replaces existing variants in a run-local table without modifying the resource defaults. */
    private List<MappingTemplate> prepareMappings(List<VmHackMapping> defaults, List<VmHackMapping> replacements) {
        Map<String, MappingTemplate> templates = new LinkedHashMap<>();
        for (VmHackMapping mapping : defaults) {
            MappingTemplate template = new MappingTemplate(mapping);
            if (templates.putIfAbsent(template.key(), template) != null)
                throw new IllegalArgumentException("Duplicate VM mapping: " + mapping.vm());
        }
        // The supported VM grammar has exactly 32 distinct command variants.
        if (templates.size() != 32) throw new IllegalArgumentException("Expected all 32 VM mapping variants");
        Set<String> replaced = new HashSet<>();
        for (VmHackMapping mapping : replacements) {
            MappingTemplate template = new MappingTemplate(mapping);
            if (!templates.containsKey(template.key()) || !replaced.add(template.key()))
                throw new IllegalArgumentException("Unknown or repeated replacement: " + mapping.vm());
            templates.put(template.key(), template);
        }
        return List.copyOf(templates.values());
    }

    /** Reports each completed mapping against its original VM instruction object. */
    private void translateModule(
            RenderedVmModule module,
            List<MappingTemplate> mappings,
            HackSymbols hackSymbols,
            List<HackInstruction> instructions,
            CompilationObserver observer) {
        for (VmInstruction instruction : module.module().instructions()) {
            List<HackInstruction> emittedInstructions =
                    expand(instruction, module.module().moduleName(), mappings, hackSymbols);
            instructions.addAll(emittedInstructions);
            observer.hackMappingEmitted(instruction, emittedInstructions);
        }
    }

    /** Chooses the rule from typed VM operands, including the two separate pointer variants. */
    private List<HackInstruction> expand(
            VmInstruction instruction, String moduleName, List<MappingTemplate> mappings, HackSymbols hackSymbols) {
        List<String> operands = VmCommandOperands.of(instruction);
        for (MappingTemplate mapping : mappings) {
            Map<String, String> values = mapping.bind(operands);
            if (values != null) return mapping.expand(moduleName, values, hackSymbols);
        }
        throw new IllegalArgumentException("Missing VM mapping: " + String.join(" ", operands));
    }

    /** Sets the VM stack start address. Standard VM commands cannot set SP directly. */
    private List<HackInstruction> initializeStack() {
        HackInstruction.Address stackStart =
                new HackInstruction.Address(Integer.toString(VmBootstrap.INITIAL_STACK_POINTER));
        HackInstruction.Compute loadAddress = new HackInstruction.Compute("D", "A", "");
        HackInstruction.Address stackPointer = new HackInstruction.Address("SP");
        HackInstruction.Compute setPointer = new HackInstruction.Compute("M", "D", "");
        return List.of(stackStart, loadAddress, stackPointer, setPointer);
    }
}
