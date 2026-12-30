package dev.yazzin.backend.nand2tetris.domain.service.vm;

import dev.yazzin.backend.nand2tetris.domain.model.vm.RenderedVmModule;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction.*;
import dev.yazzin.backend.nand2tetris.domain.model.vm.VmModule;
import dev.yazzin.backend.nand2tetris.domain.observation.compiler.CompilationObserver;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import java.util.Locale;
import lombok.NonNull;

/** Writes VM instructions as text and reports their text ranges to the observer. */
public final class VmTextRenderingService {
    /** Writes one line per instruction without collecting trace data. */
    public String render(@NonNull VmModule module) {
        return render(module, CompilationObserver.NONE);
    }

    /** Writes the VM text and reports each instruction range, excluding the newline. */
    public String render(@NonNull VmModule module, @NonNull CompilationObserver observer) {
        StringBuilder text = new StringBuilder();
        for (VmInstruction instruction : module.instructions()) {
            int startOffset = text.length();
            text.append(renderInstruction(instruction));
            SourceSpan span = new SourceSpan(startOffset, text.length() - 1);
            observer.vmInstructionRendered(instruction, span);
            text.append('\n');
        }
        // The final separator has no following instruction and would create an empty line.
        if (!text.isEmpty()) {
            text.setLength(text.length() - 1);
        }
        String renderedText = text.toString();
        RenderedVmModule renderedModule = new RenderedVmModule(module, renderedText);
        observer.vmModuleRendered(renderedModule);
        return renderedText;
    }

    /** Formats one typed VM instruction as a line of text. */
    private String renderInstruction(VmInstruction instruction) {
        return switch (instruction) {
            case Push push -> "push " + push.segment().name().toLowerCase(Locale.ROOT) + " " + push.index();
            case Pop pop -> "pop " + pop.segment().name().toLowerCase(Locale.ROOT) + " " + pop.index();
            case Arithmetic arithmetic -> arithmetic.command().name().toLowerCase(Locale.ROOT);
            case Label label -> "label " + label.name();
            case Goto jump -> "goto " + jump.label();
            case IfGoto jump -> "if-goto " + jump.label();
            case Function function -> "function " + function.functionName() + " " + function.localCount();
            case Call call -> "call " + call.functionName() + " " + call.argumentCount();
            case Return ignored -> "return";
        };
    }
}
