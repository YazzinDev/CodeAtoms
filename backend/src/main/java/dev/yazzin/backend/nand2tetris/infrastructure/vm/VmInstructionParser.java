package dev.yazzin.backend.nand2tetris.infrastructure.vm;

import dev.yazzin.backend.nand2tetris.domain.model.vm.VmArithmeticCommand;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmSegment;
import java.util.Locale;

/** Converts VM command text from bundled resources to typed instructions. */
public final class VmInstructionParser {
    /** Checks that one command has the required operands and constructs its VM instruction. */
    public VmInstruction parseInstruction(String command) {
        String[] parts = command.strip().split("\\s+");
        int expectedParts = switch (parts[0]) {
            case "push", "pop", "function", "call" -> 3;
            case "label", "goto", "if-goto" -> 2;
            default -> 1;
        };
        if (parts.length != expectedParts) {
            throw new IllegalArgumentException("Invalid VM command: " + command);
        }
        return switch (parts[0]) {
            case "push" ->
                new VmInstruction.Push(
                        VmSegment.valueOf(parts[1].toUpperCase(Locale.ROOT)), Integer.parseInt(parts[2]));
            case "pop" ->
                new VmInstruction.Pop(VmSegment.valueOf(parts[1].toUpperCase(Locale.ROOT)), Integer.parseInt(parts[2]));
            case "label" -> new VmInstruction.Label(parts[1]);
            case "goto" -> new VmInstruction.Goto(parts[1]);
            case "if-goto" -> new VmInstruction.IfGoto(parts[1]);
            case "function" -> new VmInstruction.Function(parts[1], Integer.parseInt(parts[2]));
            case "call" -> new VmInstruction.Call(parts[1], Integer.parseInt(parts[2]));
            case "return" -> new VmInstruction.Return();
            default -> new VmInstruction.Arithmetic(VmArithmeticCommand.valueOf(parts[0].toUpperCase(Locale.ROOT)));
        };
    }
}
