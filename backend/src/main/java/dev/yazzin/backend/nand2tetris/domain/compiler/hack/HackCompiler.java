package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.InvalidVmHackMappingException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.hack.VmHackMapping;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmBootstrap;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Translates VM modules to Hack instructions using mappings and one shared label namespace. */
public final class HackCompiler {

    /** Translates the first VM instruction with one template. The complete module supplies its symbol context. */
    public List<HackInstruction> compileMapping(RenderedVmModule testProgram, VmHackMapping mapping) {
        try {
            // Check the template and reserve the complete test program's symbols.
            MappingTemplate template = new MappingTemplate(mapping);
            List<RenderedVmModule> symbolContext = List.of(testProgram);
            HackSymbols hackSymbols = new HackSymbols(symbolContext);

            // Translate only the tested instruction. The caller supplies the surrounding test code.
            VmModule testModule = testProgram.module();
            VmInstruction testInstruction = testModule.instructions().getFirst();
            String moduleName = testModule.moduleName();
            List<MappingTemplate> templates = List.of(template);
            List<HackInstruction> instructions =
                    translateVmInstruction(testInstruction, moduleName, templates, hackSymbols);
            List<HackInstruction> instructionSnapshot = List.copyOf(instructions);
            return instructionSnapshot;
        } catch (IllegalArgumentException exception) {
            throw new InvalidVmHackMappingException(exception.getMessage(), exception);
        }
    }

    /** Creates fresh mapping and symbol state so repeated compilations cannot affect each other. */
    public List<HackInstruction> compile(
            List<RenderedVmModule> modules,
            boolean initializeStack,
            List<VmHackMapping> vmHackMappings,
            CompilationObserver observer) {
        List<MappingTemplate> mappingTemplates = createMappingTemplates(vmHackMappings);
        HackSymbols hackSymbols = new HackSymbols(modules);
        List<HackInstruction> instructions = new ArrayList<>();
        if (initializeStack) {
            List<HackInstruction> stackInitialization = initializeStack();
            instructions.addAll(stackInitialization);
            observer.hackStackInitializationEmitted(stackInitialization);
        }
        for (RenderedVmModule module : modules) {
            translateVmModule(module, mappingTemplates, hackSymbols, instructions, observer);
        }
        return List.copyOf(instructions);
    }

    /** Builds a complete template list with exactly one mapping per VM variant. */
    private List<MappingTemplate> createMappingTemplates(List<VmHackMapping> vmHackMappings) {
        Map<String, MappingTemplate> templates = new LinkedHashMap<>();
        for (VmHackMapping mapping : vmHackMappings) {
            MappingTemplate template = new MappingTemplate(mapping);
            String vmPatternKey = template.vmPatternKey();
            if (templates.containsKey(vmPatternKey)) {
                throw new IllegalArgumentException("Duplicate VM mapping: " + mapping.vm());
            }
            templates.put(vmPatternKey, template);
        }
        // The supported VM grammar has exactly 32 distinct command variants.
        if (templates.size() != 32) {
            throw new IllegalArgumentException("Expected all 32 VM mapping variants");
        }
        return List.copyOf(templates.values());
    }

    /** Translates each VM instruction and reports its generated Hack instructions. */
    private void translateVmModule(
            RenderedVmModule module,
            List<MappingTemplate> mappings,
            HackSymbols hackSymbols,
            List<HackInstruction> instructions,
            CompilationObserver observer) {
        for (VmInstruction instruction : module.module().instructions()) {
            List<HackInstruction> emittedInstructions =
                    translateVmInstruction(instruction, module.module().moduleName(), mappings, hackSymbols);
            instructions.addAll(emittedInstructions);
            observer.hackMappingEmitted(instruction, emittedInstructions);
        }
    }

    /** Translates a VM instruction with the template matching its operands. */
    private List<HackInstruction> translateVmInstruction(
            VmInstruction instruction, String moduleName, List<MappingTemplate> mappings, HackSymbols hackSymbols) {
        // Use the instruction's typed operands to find its VM pattern.
        List<String> vmInstructionParts = VmCommandOperands.of(instruction);

        // A matching template supplies the parameter values for Hack generation.
        for (MappingTemplate mapping : mappings) {
            Map<String, String> vmOperandValuesByParameter = mapping.matchVmOperands(vmInstructionParts);
            if (vmOperandValuesByParameter != null) {
                return mapping.createHackInstructions(moduleName, vmOperandValuesByParameter, hackSymbols);
            }
        }

        // Every VM instruction needs a matching template to produce Hack code.
        throw new IllegalArgumentException("Missing VM mapping: " + String.join(" ", vmInstructionParts));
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
