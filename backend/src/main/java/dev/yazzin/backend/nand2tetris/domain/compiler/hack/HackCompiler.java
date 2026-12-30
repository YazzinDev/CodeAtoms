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
import java.util.List;
import java.util.Map;

/** Translates VM modules to Hack instructions using mappings and one shared label namespace. */
public final class HackCompiler {

    /** Translates the first VM instruction with one template. The complete module supplies its symbol context. */
    public List<HackInstruction> compileMapping(VmModule testModule, VmHackMapping mapping) {
        // Reserve labels from the complete test program even though only its first instruction is translated.
        MappingTemplate template = VmHackMappingCatalog.validatedTemplate(mapping);
        HackSymbols hackSymbols = new HackSymbols(List.of(testModule));
        VmInstruction testInstruction = testModule.instructions().getFirst();
        return translateVmInstruction(testInstruction, testModule.moduleName(), List.of(template), hackSymbols);
    }

    /** Creates fresh mapping and symbol state so repeated compilations cannot affect each other. */
    public List<HackInstruction> compile(
            List<RenderedVmModule> modules,
            boolean initializeStack,
            List<VmHackMapping> vmHackMappings,
            CompilationObserver observer) {
        List<MappingTemplate> mappingTemplates = VmHackMappingCatalog.completeTemplates(vmHackMappings);
        List<VmModule> vmModules =
                modules.stream().map(RenderedVmModule::module).toList();
        HackSymbols hackSymbols = new HackSymbols(vmModules);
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
            if (vmOperandValuesByParameter == null) {
                continue;
            }

            // Operand substitution can turn a valid template into an invalid Hack address.
            try {
                return mapping.createHackInstructions(moduleName, vmOperandValuesByParameter, hackSymbols);
            } catch (IllegalArgumentException exception) {
                String vmCommand = String.join(" ", vmInstructionParts);
                throw new InvalidVmHackMappingException(
                        "Invalid mapping for '" + vmCommand + "': " + exception.getMessage(), exception);
            }
        }

        // Every VM instruction needs a matching template to produce Hack code.
        throw new InvalidVmHackMappingException("Missing VM mapping: " + String.join(" ", vmInstructionParts));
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
