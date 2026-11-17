package dev.yazzin.backend.nand2tetris.domain.compiler.binary;

import dev.yazzin.backend.nand2tetris.domain.exception.compiler.HackAssemblyException;
import dev.yazzin.backend.nand2tetris.domain.model.hack.HackInstruction;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** One assembly run's ROM labels and RAM variables. */
final class HackAssemblySymbols {
    private final Map<String, Integer> labelAndPredefinedAddresses = new HashMap<>();
    private final Map<String, Integer> variableAddresses = new HashMap<>();
    private final Map<String, Integer> labelAddresses = new HashMap<>();
    private int nextVariableAddress = 16;
    private boolean romLimitExceeded;

    /** Registers predefined addresses and all labels before resolving forward references. */
    HackAssemblySymbols(List<HackInstruction> instructions) {
        labelAndPredefinedAddresses.putAll(
                Map.of("SP", 0, "LCL", 1, "ARG", 2, "THIS", 3, "THAT", 4, "SCREEN", 16384, "KBD", 24576));
        for (int register = 0; register < 16; register++) {
            labelAndPredefinedAddresses.put("R" + register, register);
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
        if (labelAndPredefinedAddresses.containsKey(name)) {
            throw new HackAssemblyException("Duplicate or reserved Hack label '" + name + "'.");
        }
        labelAndPredefinedAddresses.put(name, romAddress);
        labelAddresses.put(name, romAddress);
    }

    /** Reports whether instructions or labels exceed the Hack ROM address range. */
    boolean romLimitExceeded() {
        return romLimitExceeded;
    }

    /** Allocates unknown RAM symbols in first-use order after all ROM labels are known. */
    int resolve(String operand) {
        if (operand.matches("[0-9]+")) {
            int literalAddress = Integer.parseInt(operand);
            return literalAddress;
        }

        // Labels and predefined registers already have addresses before variables are allocated.
        Integer predefinedOrLabelAddress = labelAndPredefinedAddresses.get(operand);
        if (predefinedOrLabelAddress != null) {
            return predefinedOrLabelAddress;
        }
        Integer variableAddress = variableAddresses.get(operand);
        if (variableAddress != null) {
            return variableAddress;
        }

        if (nextVariableAddress >= 16384) {
            throw new HackAssemblyException("Hack variables exceed RAM addresses 16 through 16383.");
        }
        int address = nextVariableAddress++;
        variableAddresses.put(operand, address);
        return address;
    }

    /**
     * Returns allocated RAM variable addresses, excluding ROM labels and predefined registers.
     * Mapping tests use these addresses to prepare and check the RAM cells of static variables.
     */
    Map<String, Integer> variableAddresses() {
        Map<String, Integer> variableAddressSnapshot = Map.copyOf(variableAddresses);
        return variableAddressSnapshot;
    }

    /** Supplies resolved ROM targets so mapping tests can prepare saved return addresses. */
    Map<String, Integer> labelAddresses() {
        Map<String, Integer> labelAddressSnapshot = Map.copyOf(labelAddresses);
        return labelAddressSnapshot;
    }
}
