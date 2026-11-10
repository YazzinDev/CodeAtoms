package dev.yazzin.backend.nand2tetris.domain.compiler.binary;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** One assembly run's ROM labels and RAM variables. */
final class HackAssemblySymbols {
    private final Map<String, Integer> addresses = new HashMap<>();
    private int nextVariableAddress = 16;
    private boolean romLimitExceeded;

    /** Registers predefined addresses and all labels before resolving forward references. */
    HackAssemblySymbols(List<HackInstruction> instructions) {
        addresses.putAll(Map.of("SP", 0, "LCL", 1, "ARG", 2, "THIS", 3, "THAT", 4, "SCREEN", 16384, "KBD", 24576));
        for (int register = 0; register < 16; register++) {
            addresses.put("R" + register, register);
        }
        collectLabels(instructions);
    }

    /** Records label addresses and counts instructions to determine whether the program fits in ROM. */
    private void collectLabels(List<HackInstruction> instructions) {
        int romAddress = 0;
        for (HackInstruction instruction : instructions) {
            if (instruction instanceof HackInstruction.Label label) {
                romLimitExceeded |= romAddress > 32767;
                declareLabel(label.name(), romAddress);
                continue;
            }
            romAddress++;
        }
        romLimitExceeded |= romAddress > 32768;
    }

    /** Rejects duplicate and reserved names so label references stay unambiguous. */
    private void declareLabel(String name, int romAddress) {
        if (addresses.putIfAbsent(name, romAddress) != null) {
            throw new HackAssemblyException("Duplicate or reserved Hack label '" + name + "'.");
        }
    }

    /** Reports whether instructions or labels exceed the Hack ROM address range. */
    boolean romLimitExceeded() {
        return romLimitExceeded;
    }

    /** Allocates unknown RAM symbols in first-use order after all ROM labels are known. */
    int resolve(String operand) {
        if (operand.matches("[0-9]+")) {
            return Integer.parseInt(operand);
        }
        Integer existing = addresses.get(operand);
        if (existing != null) {
            return existing;
        }
        if (nextVariableAddress >= 16384) {
            throw new HackAssemblyException("Hack variables exceed RAM addresses 16 through 16383.");
        }
        int address = nextVariableAddress++;
        addresses.put(operand, address);
        return address;
    }
}
