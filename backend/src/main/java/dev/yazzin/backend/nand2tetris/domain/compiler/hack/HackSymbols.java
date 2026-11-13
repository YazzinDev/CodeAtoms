package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.VmLinkException;
import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmSegment;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Reserves program names before allocating one shared suffix per mapping expansion. */
final class HackSymbols {
    private final Set<String> reserved = new HashSet<>(predefined());
    private final Set<String> declarations = new HashSet<>();
    private final Set<String> functions = new HashSet<>();
    private final Map<String, String> labelOwners = new HashMap<>();
    private int nextSuffix;

    /** Checks every function target, including calls from the prepared bootstrap. */
    HackSymbols(List<RenderedVmModule> modules) {
        for (RenderedVmModule module : modules) {
            reserveVmModuleSymbols(module);
        }
        for (RenderedVmModule module : modules) {
            validateVmModuleReferences(module);
        }
    }

    /** Keeps registers out of the namespace available to program and mapping labels. */
    static Set<String> predefined() {
        Set<String> names = new HashSet<>(Set.of("SP", "LCL", "ARG", "THIS", "THAT", "SCREEN", "KBD"));
        for (int index = 0; index < 16; index++) {
            names.add("R" + index);
        }
        return names;
    }

    /**
     * Retains the defining function so a jump cannot accidentally target another function's label.
     */
    private void reserveVmModuleSymbols(RenderedVmModule module) {
        String owner = module.module().moduleName();
        for (VmInstruction instruction : module.module().instructions()) {
            switch (instruction) {
                case VmInstruction.Function function -> {
                    declareCodeSymbol(function.functionName());
                    functions.add(function.functionName());
                    owner = function.functionName();
                }
                case VmInstruction.Label label -> {
                    declareCodeSymbol(label.name());
                    labelOwners.put(label.name(), owner);
                }
                default -> {}
            }
        }
    }

    /** Checks function targets and keeps RAM variables separate from code labels. */
    private void validateVmModuleReferences(RenderedVmModule module) {
        String owner = module.module().moduleName();
        for (VmInstruction instruction : module.module().instructions()) {
            switch (instruction) {
                case VmInstruction.Function function -> owner = function.functionName();
                case VmInstruction.Label ignored -> {}
                case VmInstruction.Goto jump -> validateJumpTarget(jump.label(), owner);
                case VmInstruction.IfGoto jump -> validateJumpTarget(jump.label(), owner);
                case VmInstruction.Call call -> validateFunctionTarget(call.functionName());
                case VmInstruction.Push push ->
                    reserveStaticVariable(module.module().moduleName(), push.segment(), push.index());
                case VmInstruction.Pop pop ->
                    reserveStaticVariable(module.module().moduleName(), pop.segment(), pop.index());
                default -> {}
            }
        }
    }

    /** Resolves calls against declared functions and reserves their names for generated labels. */
    private void validateFunctionTarget(String functionName) {
        if (!functions.contains(functionName)) {
            throw new VmLinkException("Missing VM function '" + functionName + "'.");
        }
        if (labelOwners.containsKey(functionName) || predefined().contains(functionName)) {
            throw new VmLinkException("Call target is not a function: " + functionName);
        }
        reserved.add(functionName);
    }

    /** Repeated static accesses share a RAM symbol but never a function or label address. */
    private void reserveStaticVariable(String module, VmSegment segment, int index) {
        if (segment != VmSegment.STATIC) {
            return;
        }
        String name = module + "." + index;
        if (declarations.contains(name)) {
            throw new VmLinkException("Static variable conflicts with code symbol: " + name);
        }
        reserved.add(name);
    }

    /** Rejects duplicate code names instead of letting an assembler overwrite their addresses. */
    private void declareCodeSymbol(String name) {
        if (reserved.contains(name)) {
            throw new VmLinkException("Duplicate or reserved VM symbol: " + name);
        }
        reserved.add(name);
        declarations.add(name);
    }

    /** VM label operands remain unchanged and must resolve in the same function. */
    private void validateJumpTarget(String label, String owner) {
        if (!owner.equals(labelOwners.get(label))) {
            throw new VmLinkException("Unresolved VM jump '" + label + "' in '" + owner + "'.");
        }
    }

    /** Skips a number if any candidate name is already reserved, then reserves the entire group. */
    Map<String, String> allocateUniqueTemplateLabels(Set<String> labels) {
        if (labels.isEmpty()) {
            return Map.of();
        }
        Map<String, String> names;
        do {
            int suffix = nextSuffix++;
            names = new LinkedHashMap<>();
            for (String label : labels) {
                names.put(label, label + "_" + suffix);
            }
        } while (!Collections.disjoint(reserved, names.values()));
        reserved.addAll(names.values());
        return names;
    }
}
