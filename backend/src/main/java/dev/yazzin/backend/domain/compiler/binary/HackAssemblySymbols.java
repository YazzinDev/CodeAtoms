package dev.yazzin.backend.domain.compiler.binary;

import dev.yazzin.backend.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.domain.model.compiler.hack.HackInstruction;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** One assembly run's ROM labels and RAM variables. */
final class HackAssemblySymbols {
    private final Map<String, Integer> addresses = new HashMap<>();
    private int nextVariableAddress = 16;

    /** Registers predefined addresses and all labels before resolving forward references. */
    HackAssemblySymbols(List<HackInstruction> instructions) {
        addresses.putAll(Map.of("SP", 0, "LCL", 1, "ARG", 2, "THIS", 3, "THAT", 4, "SCREEN", 16384, "KBD", 24576));
        for (int register = 0; register < 16; register++) addresses.put("R" + register, register);
        collectLabels(instructions);
    }

    /** Counts only A and C instructions because labels take no space in ROM. */
    private void collectLabels(List<HackInstruction> instructions) {
        int romAddress = 0;
        for (HackInstruction instruction : instructions) {
            if (instruction instanceof HackInstruction.Label label) {
                declareLabel(label.name(), romAddress);
                continue;
            }
            if (romAddress == 32768) {
                throw new HackAssemblyException("Hack program exceeds 32768 ROM instructions.");
            }
            romAddress++;
        }
    }

    /** Rejects duplicate names and labels beyond the address range of an A instruction. */
    private void declareLabel(String name, int romAddress) {
        if (romAddress > 32767) {
            throw new HackAssemblyException("Hack label '" + name + "' exceeds ROM address 32767.");
        }
        if (addresses.putIfAbsent(name, romAddress) != null) {
            throw new HackAssemblyException("Duplicate or reserved Hack label '" + name + "'.");
        }
    }

    /** Allocates unknown RAM symbols in first-use order after all ROM labels are known. */
    int resolve(String operand) {
        if (operand.matches("[0-9]+")) return Integer.parseInt(operand);
        Integer existing = addresses.get(operand);
        if (existing != null) return existing;
        if (nextVariableAddress >= 16384) {
            throw new HackAssemblyException("Hack variables exceed RAM addresses 16 through 16383.");
        }
        int address = nextVariableAddress++;
        addresses.put(operand, address);
        return address;
    }
}
