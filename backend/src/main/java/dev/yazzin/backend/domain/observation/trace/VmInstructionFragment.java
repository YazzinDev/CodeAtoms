package dev.yazzin.backend.domain.observation.trace;

import dev.yazzin.backend.domain.model.nand2tetris.vm.VmInstruction;
import dev.yazzin.backend.domain.model.shared.source.SourceSpan;
import dev.yazzin.backend.domain.model.shared.trace.fragment.Fragment;

/** A VM fragment with its instruction, module name and rendered text range. */
public record VmInstructionFragment(
        Fragment fragment, String moduleName, VmInstruction instruction, SourceSpan textSpan) {}
