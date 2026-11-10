package dev.yazzin.backend.nand2tetris.domain.compiler.hack;

import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import java.util.List;
import java.util.Locale;

/** Supplies typed VM operands to mapping selection without parsing rendered VM text. */
final class VmCommandOperands {
    private VmCommandOperands() {}

    /** Keeps the token positions identical to the mapping header's VM syntax. */
    static List<String> of(VmInstruction instruction) {
        return switch (instruction) {
            case VmInstruction.Push push ->
                List.of("push", push.segment().name().toLowerCase(Locale.ROOT), Integer.toString(push.index()));
            case VmInstruction.Pop pop ->
                List.of("pop", pop.segment().name().toLowerCase(Locale.ROOT), Integer.toString(pop.index()));
            case VmInstruction.Arithmetic arithmetic ->
                List.of(arithmetic.command().name().toLowerCase(Locale.ROOT));
            case VmInstruction.Label label -> List.of("label", label.name());
            case VmInstruction.Goto jump -> List.of("goto", jump.label());
            case VmInstruction.IfGoto jump -> List.of("if-goto", jump.label());
            case VmInstruction.Function function ->
                List.of("function", function.functionName(), Integer.toString(function.localCount()));
            case VmInstruction.Call call ->
                List.of("call", call.functionName(), Integer.toString(call.argumentCount()));
            case VmInstruction.Return ignored -> List.of("return");
        };
    }
}
