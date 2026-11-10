package dev.yazzin.backend.nand2tetris.domain.observation.trace;

import dev.yazzin.backend.nand2tetris.domain.model.vm.VmInstruction;
import dev.yazzin.backend.shared.domain.model.source.SourceSpan;
import dev.yazzin.backend.shared.domain.model.trace.fragment.Fragment;

/** A VM fragment with its instruction, module name and rendered text range. */
public record VmInstructionFragment(
        Fragment fragment, String moduleName, VmInstruction instruction, SourceSpan textSpan) {}
